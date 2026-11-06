package javalab.runner.trace;

import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.sun.jdi.AbsentInformationException;
import com.sun.jdi.Bootstrap;
import com.sun.jdi.IncompatibleThreadStateException;
import com.sun.jdi.InternalException;
import com.sun.jdi.LocalVariable;
import com.sun.jdi.Location;
import com.sun.jdi.Method;
import com.sun.jdi.ObjectCollectedException;
import com.sun.jdi.ObjectReference;
import com.sun.jdi.ReferenceType;
import com.sun.jdi.StackFrame;
import com.sun.jdi.StringReference;
import com.sun.jdi.ThreadReference;
import com.sun.jdi.VMDisconnectedException;
import com.sun.jdi.Value;
import com.sun.jdi.VirtualMachine;
import com.sun.jdi.connect.Connector;
import com.sun.jdi.connect.IllegalConnectorArgumentsException;
import com.sun.jdi.connect.ListeningConnector;
import com.sun.jdi.event.BreakpointEvent;
import com.sun.jdi.event.ClassPrepareEvent;
import com.sun.jdi.event.Event;
import com.sun.jdi.event.EventQueue;
import com.sun.jdi.event.EventSet;
import com.sun.jdi.event.ExceptionEvent;
import com.sun.jdi.event.LocatableEvent;
import com.sun.jdi.event.MethodEntryEvent;
import com.sun.jdi.event.MethodExitEvent;
import com.sun.jdi.event.MonitorContendedEnterEvent;
import com.sun.jdi.event.MonitorContendedEnteredEvent;
import com.sun.jdi.event.MonitorWaitEvent;
import com.sun.jdi.event.MonitorWaitedEvent;
import com.sun.jdi.event.StepEvent;
import com.sun.jdi.event.ThreadDeathEvent;
import com.sun.jdi.event.ThreadStartEvent;
import com.sun.jdi.event.VMDeathEvent;
import com.sun.jdi.event.VMDisconnectEvent;
import com.sun.jdi.event.VMStartEvent;
import com.sun.jdi.request.BreakpointRequest;
import com.sun.jdi.request.ClassPrepareRequest;
import com.sun.jdi.request.EventRequest;
import com.sun.jdi.request.EventRequestManager;
import com.sun.jdi.request.ExceptionRequest;
import com.sun.jdi.request.MethodEntryRequest;
import com.sun.jdi.request.MethodExitRequest;
import com.sun.jdi.request.StepRequest;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.ByteBuffer;
import java.nio.CharBuffer;
import java.nio.charset.CharsetDecoder;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import javalab.runner.ChildJvm;
import javalab.runner.Json;
import javalab.runner.SourceFile;

/**
 * Records a {@code Trace} by debugging a child JVM with JDI.
 *
 * <ol>
 *   <li>The child starts suspended with JDWP and connects back to a socket the tracer listens on
 *       (127.0.0.1, random port).
 *   <li>When the main class is prepared the tracer turns on: a line step request per thread,
 *       method entry/exit, exceptions, thread start/death, monitor contention and wait, all
 *       <b>excluding JDK, JUnit and runner classes</b> and all suspending the whole VM, so every
 *       step sees one consistent moment.
 *   <li>Each event in user code becomes one step: the event thread's stack (user frames, with
 *       locals), the objects reachable from it and from user statics and monitors
 *       ({@link HeapWalker}), every thread's state and locks, and new output.
 *   <li>{@link TraceRecorder} keeps only what changed, with a snapshot every 500 steps.
 *   <li>The run stops on exit, the time limit, the step limit or the output limit.
 * </ol>
 *
 * <p>Strings: a breakpoint on every {@code java.lang.String} constructor records which strings
 * were built at run time. The JVM creates literals (the String pool) without a constructor, so
 * a string is shown as interned iff no constructor built it.
 */
public final class Tracer {

  /** Packages whose code never produces steps. */
  static final String[] EXCLUDES = {
    "java.*", "javax.*", "jdk.*", "sun.*", "com.sun.*", "javalab.runner.child.*",
    "org.junit.*", "org.opentest4j.*", "org.apiguardian.*",
  };

  /** JVM service threads that are never shown. */
  private static final Set<String> SERVICE_THREADS =
      Set.of(
          "DestroyJavaVM", "Attach Listener", "Common-Cleaner", "process reaper",
          "Reference Handler", "Finalizer", "Signal Dispatcher", "Notification Thread");

  static final int MAX_FRAMES = 100;
  private static final int ACC_SYNTHETIC = 0x1000;

  private final TraceJob job;
  private final Set<String> userTop = new HashSet<>();
  private final TraceRecorder rec = new TraceRecorder();
  private final Set<Long> constructedStrings = new HashSet<>();
  private final HeapWalker walker;
  private final Map<ThreadReference, ThreadInfo> threads = new LinkedHashMap<>();
  private final List<ReferenceType> userTypes = new ArrayList<>();
  private final Set<ReferenceType> noStatics = new HashSet<>();
  private final Map<ReferenceType, Boolean> userTypeCache = new HashMap<>();

  private VirtualMachine vm;
  private Process process;
  private OutputReader stdout;
  private boolean enabled;
  private int nextThreadId = 1;
  private ThreadInfo mainThread;
  private String lastFile;
  private int lastLine = 1;
  private String stopOutcome;
  private ObjectNode stopError;
  private ObjectNode mainEscape;

  private static final class ThreadInfo {
    final int id;
    final ThreadReference ref;
    final String name;
    boolean begun;
    boolean ended;
    StepRequest step;
    String file;
    int line;

    ThreadInfo(int id, ThreadReference ref, String name) {
      this.id = id;
      this.ref = ref;
      this.name = name;
    }
  }

  private Tracer(TraceJob job) {
    this.job = job;
    for (String cls : job.classToFile().keySet()) {
      userTop.add(top(cls));
    }
    this.walker = new HeapWalker(this::isUserType, job.renderHints(), constructedStrings, rec.heap());
  }

  /** Runs the job and returns the trace JSON. */
  public static ObjectNode trace(TraceJob job) throws IOException {
    return new Tracer(job).run();
  }

  private ObjectNode run() throws IOException {
    Path work = job.workDir();
    Path outFile = work.resolve("stdout.bin");
    Path errFile = work.resolve("stderr.bin");
    Path inFile = work.resolve("stdin.txt");
    Files.writeString(inFile, job.stdin() == null ? "" : job.stdin(), StandardCharsets.UTF_8);

    ListeningConnector connector = listeningConnector();
    Map<String, Connector.Argument> args = connector.defaultArguments();
    args.get("localAddress").setValue("127.0.0.1");
    args.get("port").setValue("0");
    if (args.containsKey("timeout")) {
      args.get("timeout").setValue("30000");
    }
    String address;
    try {
      address = connector.startListening(args);
    } catch (IllegalConnectorArgumentsException e) {
      throw new IOException("Cannot listen for the debuggee: " + e.getMessage(), e);
    }
    String port = address.substring(address.lastIndexOf(':') + 1);

    List<String> options = ChildJvm.baseOptions(work);
    options.add(
        "-agentlib:jdwp=transport=dt_socket,server=n,suspend=y,address=127.0.0.1:" + port
            + ",includevirtualthreads=y");
    List<Path> cp = new ArrayList<>(List.of(work.resolve("classes"), work.resolve("boot")));
    cp.addAll(job.extraClasspath());
    ProcessBuilder pb = ChildJvm.builder(work, options, cp, job.bootMain(), job.bootArgs());
    pb.redirectOutput(outFile.toFile()).redirectError(errFile.toFile()).redirectInput(inFile.toFile());

    long started = System.nanoTime();
    try {
      process = pb.start();
      vm = accept(connector, args, errFile);
      stdout = new OutputReader(outFile, job.limits().maxOutputBytes());
      long deadline = started + TimeUnit.MILLISECONDS.toNanos(job.limits().timeoutMs());
      loop(deadline);
    } finally {
      try {
        connector.stopListening(args);
      } catch (IOException | IllegalConnectorArgumentsException | RuntimeException ignored) {
        // already stopped
      }
      if (vm != null) {
        try {
          vm.dispose();
        } catch (VMDisconnectedException ignored) {
          // gone
        }
      }
      if (process != null) {
        if (stopOutcome == null) {
          try {
            process.waitFor(2, TimeUnit.SECONDS);
          } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
          }
        }
        ChildJvm.kill(process);
      }
    }
    rec.finish(stdout == null ? "" : stdout.read());
    return build(readCapped(errFile, job.limits().maxOutputBytes()));
  }

  private static ListeningConnector listeningConnector() {
    for (ListeningConnector c : Bootstrap.virtualMachineManager().listeningConnectors()) {
      if (c.name().equals("com.sun.jdi.SocketListen")) {
        return c;
      }
    }
    throw new IllegalStateException("JDI socket connector not available (needs module jdk.jdi)");
  }

  private VirtualMachine accept(
      ListeningConnector connector, Map<String, Connector.Argument> args, Path errFile)
      throws IOException {
    CompletableFuture<VirtualMachine> f =
        CompletableFuture.supplyAsync(
            () -> {
              try {
                return connector.accept(args);
              } catch (IOException | IllegalConnectorArgumentsException e) {
                throw new IllegalStateException(e.getMessage(), e);
              }
            });
    long until = System.nanoTime() + TimeUnit.SECONDS.toNanos(30);
    while (true) {
      try {
        return f.get(100, TimeUnit.MILLISECONDS);
      } catch (TimeoutException e) {
        if (!process.isAlive() || System.nanoTime() > until) {
          f.cancel(true);
          throw new IOException(
              "The program's JVM did not start: " + readCapped(errFile, 4000).strip());
        }
      } catch (InterruptedException e) {
        Thread.currentThread().interrupt();
        throw new IOException("Interrupted while starting the program");
      } catch (ExecutionException e) {
        throw new IOException("Could not attach to the program's JVM: " + e.getCause().getMessage());
      }
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Event loop

  private void loop(long deadline) {
    EventQueue queue = vm.eventQueue();
    try {
      while (true) {
        long remaining = TimeUnit.NANOSECONDS.toMillis(deadline - System.nanoTime());
        if (remaining <= 0) {
          stop("timeout", "Timeout", "Stopped after " + seconds(job.limits().timeoutMs()) + " (time limit)");
          return;
        }
        EventSet set = queue.remove(remaining);
        if (set == null) {
          continue;
        }
        boolean done = false;
        for (Event e : set) {
          if (e instanceof VMDeathEvent || e instanceof VMDisconnectEvent) {
            done = true;
            continue;
          }
          handle(e);
          if (stopOutcome != null) {
            return;
          }
        }
        if (done) {
          return;
        }
        set.resume();
      }
    } catch (VMDisconnectedException e) {
      // the program ended
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    }
  }

  private void handle(Event e) {
    try {
      if (e instanceof VMStartEvent s) {
        mainThread = register(s.thread(), "main");
        ClassPrepareRequest main = erm().createClassPrepareRequest();
        main.addClassFilter(job.mainClass());
        main.setSuspendPolicy(EventRequest.SUSPEND_ALL);
        main.enable();
        ClassPrepareRequest user = erm().createClassPrepareRequest();
        exclude(user::addClassExclusionFilter);
        user.setSuspendPolicy(EventRequest.SUSPEND_NONE);
        user.enable();
      } else if (e instanceof ClassPrepareEvent p) {
        ReferenceType t = p.referenceType();
        if (isUserType(t) && !userTypes.contains(t)) {
          userTypes.add(t);
        }
        if (!enabled && t.name().equals(job.mainClass())) {
          enable();
        }
      } else if (e instanceof BreakpointEvent b) {
        ObjectReference self = b.thread().frame(0).thisObject();
        if (self != null) {
          constructedStrings.add(self.uniqueID());
        }
      } else if (e instanceof ThreadStartEvent ts) {
        onThreadStart(ts.thread());
      } else if (e instanceof ThreadDeathEvent td) {
        onThreadDeath(td.thread());
      } else if (e instanceof MethodEntryEvent me) {
        onMethod(me, me.method(), "call", null);
      } else if (e instanceof MethodExitEvent mx) {
        onMethod(mx, mx.method(), "return", mx);
      } else if (e instanceof StepEvent st) {
        ThreadInfo info = threads.get(st.thread());
        if (info != null && isUserLocation(st.location())) {
          if (!info.begun) {
            begin(info, st.location());
          }
          record(info, "line", st.location(), true, null, null, null, null);
        }
      } else if (e instanceof ExceptionEvent ex) {
        onException(ex);
      } else if (e instanceof MonitorContendedEnterEvent mc) {
        onLockWait(mc.thread(), mc.monitor(), "BLOCKED");
      } else if (e instanceof MonitorWaitEvent mw) {
        onLockWait(mw.thread(), mw.monitor(), mw.timeout() > 0 ? "TIMED_WAITING" : "WAITING");
      } else if (e instanceof MonitorContendedEnteredEvent || e instanceof MonitorWaitedEvent) {
        ThreadInfo info = threads.get(((LocatableEvent) e).thread());
        if (info != null && info.begun && rec.size() > 0) {
          record(info, null, null, false, null, null, null, null);
        }
      }
    } catch (IncompatibleThreadStateException | ObjectCollectedException | InternalException ex) {
      // a thread or object went away under us: skip this event
    }
  }

  private EventRequestManager erm() {
    return vm.eventRequestManager();
  }

  private static void exclude(java.util.function.Consumer<String> add) {
    for (String p : EXCLUDES) {
      add.accept(p);
    }
  }

  /** Turns on everything once the main class is prepared (JDK start-up runs at full speed). */
  private void enable() {
    enabled = true;
    MethodEntryRequest entry = erm().createMethodEntryRequest();
    exclude(entry::addClassExclusionFilter);
    entry.setSuspendPolicy(EventRequest.SUSPEND_ALL);
    entry.enable();
    MethodExitRequest exit = erm().createMethodExitRequest();
    exclude(exit::addClassExclusionFilter);
    exit.setSuspendPolicy(EventRequest.SUSPEND_ALL);
    exit.enable();
    ExceptionRequest ex = erm().createExceptionRequest(null, true, true);
    ex.setSuspendPolicy(EventRequest.SUSPEND_ALL);
    ex.enable();
    var ts = erm().createThreadStartRequest();
    ts.setSuspendPolicy(EventRequest.SUSPEND_ALL);
    ts.enable();
    var td = erm().createThreadDeathRequest();
    td.setSuspendPolicy(EventRequest.SUSPEND_ALL);
    td.enable();
    if (vm.canRequestMonitorEvents()) {
      for (EventRequest r :
          List.of(
              erm().createMonitorContendedEnterRequest(),
              erm().createMonitorContendedEnteredRequest(),
              erm().createMonitorWaitRequest(),
              erm().createMonitorWaitedRequest())) {
        r.setSuspendPolicy(EventRequest.SUSPEND_ALL);
        r.enable();
      }
    }
    for (ReferenceType t : vm.classesByName("java.lang.String")) {
      for (Method m : t.methods()) {
        if (m.isConstructor() && m.location() != null) {
          BreakpointRequest bp = erm().createBreakpointRequest(m.location());
          bp.setSuspendPolicy(EventRequest.SUSPEND_EVENT_THREAD);
          bp.enable();
        }
      }
    }
  }

  private StepRequest stepRequest(ThreadReference t) {
    StepRequest r = erm().createStepRequest(t, StepRequest.STEP_LINE, StepRequest.STEP_INTO);
    exclude(r::addClassExclusionFilter);
    r.setSuspendPolicy(EventRequest.SUSPEND_ALL);
    r.enable();
    return r;
  }

  private ThreadInfo register(ThreadReference t, String name) {
    ThreadInfo info = new ThreadInfo(nextThreadId++, t, name);
    threads.put(t, info);
    return info;
  }

  private void onThreadStart(ThreadReference t) {
    if (threads.containsKey(t)) {
      return;
    }
    String name = t.name();
    if (SERVICE_THREADS.contains(name)) {
      return;
    }
    try {
      if (t.threadGroup() != null && t.threadGroup().name().equals("system")) {
        return;
      }
    } catch (VMDisconnectedException e) {
      throw e;
    } catch (RuntimeException ignored) {
      // virtual threads and terminated threads may not report a group
    }
    if (name == null || name.isEmpty()) {
      name = "virtual-" + nextThreadId;
    }
    ThreadInfo info = register(t, name);
    info.step = stepRequest(t);
    if (rec.size() > 0) {
      info.begun = true;
      record(info, "thread-start", null, false, null, null, null, null);
    }
  }

  private void onThreadDeath(ThreadReference t) {
    ThreadInfo info = threads.get(t);
    if (info == null || info.ended) {
      return;
    }
    info.ended = true;
    if (info.step != null) {
      erm().deleteEventRequest(info.step);
      info.step = null;
    }
    if (info.begun && rec.size() > 0) {
      ArrayNode empty = rec.stackOf(info.id) == null ? null : Json.NODES.arrayNode();
      recordFrames(info, "thread-end", null, empty, null, null, null, null);
    }
  }

  private void onMethod(LocatableEvent e, Method m, String event, MethodExitEvent exit) {
    ThreadInfo info = threads.get(e.thread());
    if (info == null || !isUserLocation(e.location())) {
      return;
    }
    if (m.isBridge() || (m.isSynthetic() && !m.name().startsWith("lambda$"))) {
      return;
    }
    if (!info.begun) {
      begin(info, e.location()); // the thread's first user frame: no separate "call"
      if (exit == null) {
        return;
      }
    }
    Value ret = null;
    boolean hasReturn = false;
    if (exit != null && !m.returnTypeName().equals("void") && vm.canGetMethodReturnValues()) {
      ret = exit.returnValue();
      hasReturn = true;
    }
    record(info, event, e.location(), true, hasReturn ? new Holder(ret) : null, null, null, null);
  }

  private void begin(ThreadInfo info, Location loc) {
    info.begun = true;
    if (info.step == null && !info.ended) {
      // Created here, with the thread in user code: a step request created while the thread was
      // deep in class loading did not reliably report steps.
      info.step = stepRequest(info.ref);
    }
    record(info, "thread-start", loc, true, null, null, null, null);
  }

  private void onException(ExceptionEvent e) throws IncompatibleThreadStateException {
    ThreadInfo info = threads.get(e.thread());
    if (info == null) {
      return;
    }
    List<StackFrame> all = e.thread().frames();
    Location catchLoc = e.catchLocation();
    int ci = all.size();
    if (catchLoc != null) {
      for (int i = 0; i < all.size(); i++) {
        if (all.get(i).location().method().equals(catchLoc.method())) {
          ci = i;
          break;
        }
      }
    }
    Location topUser = null;
    boolean caughtInUser = false;
    for (int i = 0; i < all.size(); i++) {
      Location l = all.get(i).location();
      if (isUserLocation(l)) {
        if (i <= ci && topUser == null) {
          topUser = l; // the innermost user frame the exception leaves (or is caught in)
        }
        if (i >= ci) {
          caughtInUser = true;
        }
      }
    }
    if (topUser == null) {
      return; // thrown and caught inside the JDK: user code never sees it
    }
    ObjectReference ex = e.exception();
    String type = ex.referenceType().name();
    String message = detailMessage(ex);
    StringBuilder note = new StringBuilder(TypeNames.simpleClassName(type));
    if (message != null) {
      note.append(": ").append(message);
    }
    if (caughtInUser && catchLoc != null) {
      note.append(" — caught in ")
          .append(catchLoc.method().name())
          .append(" (line ")
          .append(catchLoc.lineNumber())
          .append(')');
    } else {
      note.append(" — not caught");
    }
    if (!info.begun) {
      begin(info, topUser);
    }
    record(info, "exception", topUser, true, null, null, note.toString(), null);
    if (!caughtInUser && info == mainThread) {
      ObjectNode err = Json.object();
      err.put("type", type);
      err.put("message", message == null ? "" : message);
      err.put("file", fileOf(topUser.declaringType()));
      err.put("line", Math.max(1, topUser.lineNumber()));
      mainEscape = err;
    }
  }

  private static String detailMessage(ObjectReference ex) {
    var f = ex.referenceType().fieldByName("detailMessage");
    if (f == null) {
      return null;
    }
    Value v = ex.getValue(f);
    return v instanceof StringReference s ? s.value() : null;
  }

  private void onLockWait(ThreadReference t, ObjectReference monitor, String state) {
    ThreadInfo info = threads.get(t);
    if (info == null || !info.begun || rec.size() == 0) {
      return;
    }
    Location at = topUserLocation(t);
    record(info, "lock-wait", at, at != null, null, monitor, null, state);
  }

  private Location topUserLocation(ThreadReference t) {
    try {
      for (StackFrame f : t.frames()) {
        if (isUserLocation(f.location())) {
          return f.location();
        }
      }
    } catch (IncompatibleThreadStateException e) {
      // not suspended
    }
    return null;
  }

  // ---------------------------------------------------------------------------------------------
  // Recording one event

  /** Wraps a return value so "returns null" and "no return value" differ. */
  private record Holder(Value value) {}

  private void record(
      ThreadInfo info,
      String event,
      Location loc,
      boolean readFrames,
      Holder ret,
      ObjectReference lock,
      String note,
      String lockState) {
    walker.begin();
    ArrayNode frames = readFrames ? framesOf(info.ref) : null;
    recordWith(info, event, loc, frames, ret, lock, note, lockState);
  }

  private void recordFrames(
      ThreadInfo info,
      String event,
      Location loc,
      ArrayNode frames,
      Holder ret,
      ObjectReference lock,
      String note,
      String lockState) {
    walker.begin();
    recordWith(info, event, loc, frames, ret, lock, note, lockState);
  }

  private void recordWith(
      ThreadInfo info,
      String event,
      Location loc,
      ArrayNode frames,
      Holder ret,
      ObjectReference lock,
      String note,
      String lockState) {
    ObjectNode retNode = ret == null ? null : walker.value(ret.value());
    String lockId = lock == null ? null : walker.root(lock);
    List<ObjectNode> statics = new ArrayList<>();
    for (ReferenceType t : userTypes) {
      if (noStatics.contains(t) || !t.isInitialized()) {
        continue;
      }
      ObjectNode s = walker.statics(t);
      if (s == null) {
        noStatics.add(t);
      } else {
        statics.add(s);
      }
    }
    ArrayNode before = rec.threads();
    ArrayNode now = readThreads(info, lockId, lockState);
    Map<String, ObjectNode> walked = walker.finish();
    for (ObjectNode s : statics) {
      walked.put(s.get("id").asText(), s);
    }

    String file;
    int line;
    if (loc != null && isUserLocation(loc)) {
      file = fileOf(loc.declaringType());
      line = loc.lineNumber();
    } else if (info.file != null) {
      file = info.file;
      line = info.line;
    } else {
      file = lastFile != null ? lastFile : mainFile();
      line = lastLine;
    }

    List<TraceRecorder.Draft> drafts = new ArrayList<>();
    lockDrafts(before, now, drafts);
    if (event != null) {
      drafts.add(new TraceRecorder.Draft(event, info.id, file, line, frames, retNode, lockId, note));
    }
    rec.emit(drafts, walked, now, stdout.read());

    if (event != null && loc != null) {
      info.file = file;
      info.line = line;
    }
    if (!drafts.isEmpty()) {
      lastFile = file;
      lastLine = line;
    }
    if (stdout.overLimit()) {
      stop("step-limit", "OutputLimit",
          "Stopped after " + kb(job.limits().maxOutputBytes()) + " of output (output limit)");
    } else if (rec.size() >= job.limits().maxSteps()) {
      stop("step-limit", "StepLimit",
          "Stopped after " + String.format("%,d", job.limits().maxSteps()) + " steps (step limit)");
    }
  }

  /** lock-acquire / lock-release steps for monitors a thread gained or lost since the last step. */
  private void lockDrafts(ArrayNode before, ArrayNode now, List<TraceRecorder.Draft> out) {
    Map<Integer, Set<String>> prev = holdsById(before);
    Map<Integer, Set<String>> next = holdsById(now);
    for (ThreadInfo t : threads.values()) {
      if (!t.begun) {
        continue;
      }
      Set<String> a = prev.getOrDefault(t.id, Set.of());
      Set<String> b = next.getOrDefault(t.id, Set.of());
      String file = t.file != null ? t.file : (lastFile != null ? lastFile : mainFile());
      int line = t.file != null ? t.line : lastLine;
      for (String id : a) {
        if (!b.contains(id)) {
          out.add(new TraceRecorder.Draft("lock-release", t.id, file, line, null, null, id, null));
        }
      }
      for (String id : b) {
        if (!a.contains(id)) {
          out.add(new TraceRecorder.Draft("lock-acquire", t.id, file, line, null, null, id, null));
        }
      }
    }
  }

  private static Map<Integer, Set<String>> holdsById(ArrayNode threads) {
    Map<Integer, Set<String>> out = new HashMap<>();
    if (threads == null) {
      return out;
    }
    for (var t : threads) {
      Set<String> s = new java.util.LinkedHashSet<>();
      t.get("holds").forEach(h -> s.add(h.asText()));
      out.put(t.get("id").asInt(), s);
    }
    return out;
  }

  /** Every shown thread: state, monitors held, monitor waited for. */
  private ArrayNode readThreads(ThreadInfo eventThread, String lockId, String lockState) {
    ArrayNode arr = Json.NODES.arrayNode();
    for (ThreadInfo t : threads.values()) {
      if (!t.begun && t != eventThread) {
        continue;
      }
      ObjectNode n = arr.addObject();
      n.put("id", t.id);
      n.put("name", t.name);
      ArrayNode holds = Json.NODES.arrayNode();
      String state;
      String waitingOn = null;
      if (t.ended) {
        state = "TERMINATED";
      } else {
        state = state(t.ref);
        try {
          if (vm.canGetOwnedMonitorInfo()) {
            for (ObjectReference m : t.ref.ownedMonitors()) {
              holds.add(walker.root(m));
            }
          }
          if (vm.canGetCurrentContendedMonitor() && !state.equals("RUNNABLE")) {
            ObjectReference c = t.ref.currentContendedMonitor();
            if (c != null) {
              waitingOn = walker.root(c);
            }
          }
        } catch (IncompatibleThreadStateException | ObjectCollectedException ignored) {
          // not suspended or gone
        }
        if (t == eventThread && lockState != null) {
          state = lockState;
          waitingOn = lockId;
          if (!lockState.equals("BLOCKED")) {
            ArrayNode kept = Json.NODES.arrayNode();
            holds.forEach(h -> {
              if (!h.asText().equals(lockId)) {
                kept.add(h);
              }
            });
            holds = kept; // wait() releases the monitor
          }
        } else if (t == eventThread) {
          state = "RUNNABLE";
        }
      }
      n.put("state", state);
      n.set("holds", holds);
      if (waitingOn != null) {
        n.put("waitingOn", waitingOn);
      }
    }
    return arr;
  }

  private static String state(ThreadReference t) {
    return switch (t.status()) {
      case ThreadReference.THREAD_STATUS_MONITOR -> "BLOCKED";
      case ThreadReference.THREAD_STATUS_WAIT -> "WAITING";
      case ThreadReference.THREAD_STATUS_SLEEPING -> "TIMED_WAITING";
      case ThreadReference.THREAD_STATUS_ZOMBIE -> "TERMINATED";
      case ThreadReference.THREAD_STATUS_NOT_STARTED -> "NEW";
      default -> "RUNNABLE";
    };
  }

  /** The thread's user frames, top first, at most {@link #MAX_FRAMES}. */
  private ArrayNode framesOf(ThreadReference t) {
    ArrayNode arr = Json.NODES.arrayNode();
    List<StackFrame> frames;
    try {
      int count = t.frameCount();
      frames = t.frames(0, Math.min(count, MAX_FRAMES * 4));
    } catch (IncompatibleThreadStateException e) {
      return arr;
    }
    for (StackFrame f : frames) {
      if (arr.size() >= MAX_FRAMES) {
        break;
      }
      Location loc = f.location();
      if (!isUserLocation(loc)) {
        continue;
      }
      ObjectNode fr = arr.addObject();
      fr.put("method", loc.method().name());
      fr.put("cls", loc.declaringType().name());
      fr.put("line", Math.max(1, loc.lineNumber()));
      ObjectReference self = f.thisObject();
      String selfId = self == null ? null : walker.root(self);
      ArrayNode locals = fr.putArray("locals");
      try {
        List<LocalVariable> vars = f.visibleVariables();
        Map<LocalVariable, Value> values = f.getValues(vars);
        for (LocalVariable v : vars) {
          ObjectNode l = locals.addObject();
          l.put("name", v.name());
          String sig = v.genericSignature() != null ? v.genericSignature() : v.signature();
          l.put("type", TypeNames.simple(sig));
          l.set("value", walker.value(values.get(v)));
        }
      } catch (AbsentInformationException ignored) {
        // compiled without -g (never for user code)
      }
      if (selfId != null) {
        fr.put("thisRef", selfId);
      }
    }
    return arr;
  }

  private void stop(String outcome, String type, String message) {
    stopOutcome = outcome;
    stopError = Json.object();
    stopError.put("type", type);
    stopError.put("message", message);
    if (lastFile != null) {
      stopError.put("file", lastFile);
      stopError.put("line", Math.max(1, lastLine));
    }
    try {
      vm.suspend();
    } catch (RuntimeException ignored) {
      // gone
    }
  }

  // ---------------------------------------------------------------------------------------------

  private boolean isUserType(ReferenceType t) {
    return userTypeCache.computeIfAbsent(
        t,
        k -> {
          String name = k.name();
          if (name.contains("$$Lambda") || name.contains("/")) {
            return false;
          }
          if ((k.modifiers() & ACC_SYNTHETIC) != 0) {
            return false;
          }
          return userTop.contains(top(name));
        });
  }

  private boolean isUserLocation(Location l) {
    return l != null && l.lineNumber() > 0 && isUserType(l.declaringType());
  }

  private static String top(String binaryName) {
    int d = binaryName.indexOf('$');
    return d < 0 ? binaryName : binaryName.substring(0, d);
  }

  private String fileOf(ReferenceType t) {
    String f = job.classToFile().get(t.name());
    if (f == null) {
      f = job.classToFile().get(top(t.name()));
    }
    return f != null ? f : mainFile();
  }

  private String mainFile() {
    String f = job.classToFile().get(job.mainClass());
    if (f != null) {
      return f;
    }
    return job.files().isEmpty() ? "Main.java" : job.files().get(0).path();
  }

  private ObjectNode build(String stderr) {
    ObjectNode t = Json.object();
    t.put("version", 1);
    t.put("source", "runner");
    ArrayNode files = t.putArray("files");
    for (SourceFile f : job.files()) {
      files.addObject().put("path", f.path()).put("content", f.content());
    }
    t.put("mainClass", job.mainClass());
    t.set("steps", rec.steps());
    t.put("stdout", rec.stdout());
    t.put("stderr", stderr);
    if (stopOutcome != null) {
      t.put("outcome", stopOutcome);
      t.set("error", stopError);
    } else if (mainEscape != null) {
      refineMessage(mainEscape, stderr);
      t.put("outcome", "exception");
      t.set("error", mainEscape);
    } else {
      t.put("outcome", "ok");
    }
    return t;
  }

  /** Helpful NullPointerException messages are computed lazily: take the JVM's own report. */
  private static void refineMessage(ObjectNode err, String stderr) {
    String type = err.get("type").asText();
    for (String l : stderr.split("\n")) {
      int at = l.indexOf(type);
      if (l.startsWith("Exception in thread") && at >= 0) {
        String rest = l.substring(at + type.length());
        if (rest.startsWith(": ")) {
          err.put("message", rest.substring(2).strip());
        }
        return;
      }
    }
  }

  static String seconds(long ms) {
    return ms % 1000 == 0 ? (ms / 1000) + " s" : String.format("%.1f s", ms / 1000.0);
  }

  static String kb(int bytes) {
    return bytes % (1 << 20) == 0 ? (bytes >> 20) + " MB" : (bytes / 1024) + " KB";
  }

  static String readCapped(Path file, int max) {
    try {
      if (!Files.exists(file)) {
        return "";
      }
      byte[] b = Files.readAllBytes(file);
      String s = new String(b, 0, Math.min(b.length, max), StandardCharsets.UTF_8);
      return b.length > max ? s + "\n[output truncated]\n" : s;
    } catch (IOException e) {
      return "";
    }
  }

  /** Reads what the child has written to its stdout file since the last call (UTF-8 safe). */
  static final class OutputReader {
    private final Path file;
    private final int max;
    private long offset;
    private long total;
    private boolean over;
    private final CharsetDecoder decoder =
        StandardCharsets.UTF_8
            .newDecoder()
            .onMalformedInput(CodingErrorAction.REPLACE)
            .onUnmappableCharacter(CodingErrorAction.REPLACE);
    private ByteBuffer leftover = ByteBuffer.allocate(0);

    OutputReader(Path file, int max) {
      this.file = file;
      this.max = max;
    }

    boolean overLimit() {
      return over;
    }

    String read() {
      if (over) {
        return "";
      }
      try (RandomAccessFile f = new RandomAccessFile(file.toFile(), "r")) {
        long len = f.length();
        if (len <= offset) {
          return "";
        }
        long allowed = max - total;
        int n = (int) Math.min(len - offset, Math.max(0, allowed));
        if (len - offset > allowed) {
          over = true;
        }
        byte[] buf = new byte[n];
        f.seek(offset);
        f.readFully(buf);
        offset += n;
        total += n;
        ByteBuffer in = ByteBuffer.allocate(leftover.remaining() + n);
        in.put(leftover).put(buf).flip();
        CharBuffer out = CharBuffer.allocate(in.remaining() + 1);
        decoder.decode(in, out, over);
        leftover = ByteBuffer.allocate(in.remaining());
        leftover.put(in).flip();
        out.flip();
        return out.toString();
      } catch (IOException e) {
        return "";
      }
    }
  }
}
