package javalab.runner.child;

import java.io.FileDescriptor;
import java.io.FileOutputStream;
import java.io.PrintStream;
import java.io.StringWriter;
import java.lang.annotation.Annotation;
import java.lang.reflect.Constructor;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.platform.engine.TestExecutionResult;
import org.junit.platform.engine.TestSource;
import org.junit.platform.engine.discovery.DiscoverySelectors;
import org.junit.platform.engine.support.descriptor.MethodSource;
import org.junit.platform.launcher.Launcher;
import org.junit.platform.launcher.LauncherDiscoveryRequest;
import org.junit.platform.launcher.TestExecutionListener;
import org.junit.platform.launcher.TestIdentifier;
import org.junit.platform.launcher.TestPlan;
import org.junit.platform.launcher.core.LauncherDiscoveryRequestBuilder;
import org.junit.platform.launcher.core.LauncherFactory;

/**
 * Entry point of a test child JVM. Uses the JDK and the JUnit Platform only.
 *
 * <ul>
 *   <li>{@code TestMain run <resultsFile> <class>...}: runs the classes and writes one line per
 *       test to the results file: {@code P\t<json>} for every test in the plan, then
 *       {@code R\t<json>} as each finishes. Lines are flushed at once, so a run killed by the time
 *       limit still reports what finished.
 *   <li>{@code TestMain single <class>#<method>}: runs one test method directly (used to trace
 *       it, see {@link #runDirectly}); a failure ends the JVM like an uncaught exception.
 * </ul>
 */
public final class TestMain {
  private TestMain() {}

  public static void main(String[] args) throws Throwable {
    if (args.length >= 2 && args[0].equals("single")) {
      // unbuffered, as in TraceMain: output lands on the right step
      System.setOut(new PrintStream(new FileOutputStream(FileDescriptor.out), true, StandardCharsets.UTF_8));
      System.setErr(new PrintStream(new FileOutputStream(FileDescriptor.err), true, StandardCharsets.UTF_8));
      String[] parts = args[1].split("#", 2);
      runDirectly(Class.forName(parts[0], false, ClassLoader.getSystemClassLoader()), parts[1]);
      return;
    }
    if (args.length < 2 || !args[0].equals("run")) {
      throw new IllegalArgumentException("usage: TestMain run <resultsFile> <class>... | single <class>#<method>");
    }
    Path results = Path.of(args[1]);
    List<org.junit.platform.engine.DiscoverySelector> selectors = new ArrayList<>();
    for (int i = 2; i < args.length; i++) {
      selectors.add(DiscoverySelectors.selectClass(args[i]));
    }
    try (PrintStream out =
        new PrintStream(Files.newOutputStream(results), true, StandardCharsets.UTF_8)) {
      Launcher launcher = LauncherFactory.create();
      LauncherDiscoveryRequest req =
          LauncherDiscoveryRequestBuilder.request().selectors(selectors).build();
      launcher.execute(req, new Listener(out));
    }
    System.exit(0);
  }

  /**
   * Runs one test method the way JUnit would for a plain test, without the engine: {@code
   * @BeforeAll}, a new instance, {@code @BeforeEach}, the test, {@code @AfterEach}, {@code
   * @AfterAll} (superclass methods first, "after" methods in reverse). Used to trace a test: the
   * trace then shows only the test's own code. A failure is rethrown from {@code main}, so the JVM
   * reports it like an uncaught exception.
   */
  static void runDirectly(Class<?> cls, String methodName) throws Throwable {
    Method test = null;
    for (Class<?> k = cls; k != null && test == null; k = k.getSuperclass()) {
      for (Method m : k.getDeclaredMethods()) {
        if (m.getName().equals(methodName) && m.getParameterCount() == 0) {
          test = m;
        }
      }
    }
    if (test == null) {
      throw new NoSuchMethodException(cls.getName() + "#" + methodName + "() (a test without parameters)");
    }
    Throwable failure = null;
    Object instance = null;
    try {
      invokeAll(cls, null, "BeforeAll", false);
      Constructor<?> ctor = cls.getDeclaredConstructor();
      ctor.setAccessible(true);
      instance = ctor.newInstance();
      try {
        invokeAll(cls, instance, "BeforeEach", false);
        invoke(test, instance);
      } finally {
        invokeAll(cls, instance, "AfterEach", true);
      }
    } catch (Throwable t) {
      failure = t;
    } finally {
      try {
        invokeAll(cls, null, "AfterAll", true);
      } catch (Throwable t) {
        if (failure == null) {
          failure = t;
        }
      }
    }
    if (failure != null) {
      throw failure;
    }
  }

  private static void invokeAll(Class<?> cls, Object instance, String annotation, boolean reverse)
      throws Throwable {
    List<Class<?>> chain = new ArrayList<>();
    for (Class<?> k = cls; k != null && k != Object.class; k = k.getSuperclass()) {
      chain.add(0, k);
    }
    if (reverse) {
      java.util.Collections.reverse(chain);
    }
    for (Class<?> k : chain) {
      for (Method m : k.getDeclaredMethods()) {
        for (Annotation a : m.getAnnotations()) {
          if (a.annotationType().getName().equals("org.junit.jupiter.api." + annotation)) {
            invoke(m, Modifier.isStatic(m.getModifiers()) ? null : instance);
          }
        }
      }
    }
  }

  private static void invoke(Method m, Object target) throws Throwable {
    m.setAccessible(true);
    try {
      m.invoke(target);
    } catch (InvocationTargetException e) {
      Throwable t = e.getCause();
      TraceMain.trim(t);
      throw t;
    }
  }

  /** Writes plan and result lines. */
  static final class Listener implements TestExecutionListener {
    private final PrintStream out;
    private final java.util.Map<String, Long> started = new java.util.HashMap<>();

    Listener(PrintStream out) {
      this.out = out;
    }

    @Override
    public void testPlanExecutionStarted(TestPlan plan) {
      for (TestIdentifier root : plan.getRoots()) {
        for (TestIdentifier id : plan.getDescendants(root)) {
          if (id.isTest()) {
            line("P", id, null, null, 0);
          }
        }
      }
    }

    @Override
    public void executionStarted(TestIdentifier id) {
      started.put(id.getUniqueId(), System.nanoTime());
    }

    @Override
    public void executionSkipped(TestIdentifier id, String reason) {
      if (id.isTest()) {
        line("S", id, "skip", reason, 0);
      }
    }

    @Override
    public void executionFinished(TestIdentifier id, TestExecutionResult r) {
      if (!id.isTest()) {
        return;
      }
      Long t0 = started.get(id.getUniqueId());
      double ms = t0 == null ? 0 : (System.nanoTime() - t0) / 1_000_000.0;
      Optional<Throwable> t = r.getThrowable();
      String status;
      String message = null;
      switch (r.getStatus()) {
        case SUCCESSFUL -> status = "pass";
        case ABORTED -> {
          status = "error";
          message = "Aborted: " + t.map(Throwable::getMessage).orElse("assumption failed");
        }
        default -> {
          Throwable th = t.orElse(null);
          status = th instanceof AssertionError ? "fail" : "error";
          message = describe(th);
        }
      }
      line("R", id, status, message, ms);
    }

    private void line(String kind, TestIdentifier id, String status, String message, double ms) {
      String cls = "";
      String method = "";
      Optional<TestSource> src = id.getSource();
      if (src.isPresent() && src.get() instanceof MethodSource m) {
        cls = m.getClassName();
        method = m.getMethodName();
      }
      StringBuilder sb = new StringBuilder();
      sb.append(kind).append('\t').append('{');
      field(sb, "id", id.getUniqueId()).append(',');
      field(sb, "cls", cls).append(',');
      field(sb, "method", method).append(',');
      field(sb, "name", id.getLegacyReportingName());
      if (status != null) {
        sb.append(',');
        field(sb, "status", status);
      }
      if (message != null) {
        sb.append(',');
        field(sb, "message", message);
      }
      sb.append(",\"durationMs\":").append(Math.round(ms * 1000) / 1000.0).append('}');
      out.println(sb);
    }
  }

  /** "expected: <1> but was: <2>" for assertions; "Type: message (at File.java:12)" otherwise. */
  static String describe(Throwable t) {
    if (t == null) {
      return "failed";
    }
    String msg = t instanceof AssertionError && t.getMessage() != null ? t.getMessage() : t.toString();
    for (StackTraceElement e : t.getStackTrace()) {
      String c = e.getClassName();
      if (!(c.startsWith("java.") || c.startsWith("jdk.") || c.startsWith("sun.")
          || c.startsWith("org.junit.") || c.startsWith("org.opentest4j.")
          || c.startsWith("javalab.runner.child."))) {
        if (e.getFileName() != null && e.getLineNumber() > 0) {
          msg += " (at " + e.getFileName() + ":" + e.getLineNumber() + ")";
        }
        break;
      }
    }
    return msg;
  }

  static StringBuilder field(StringBuilder sb, String name, String value) {
    sb.append('"').append(name).append("\":");
    return quote(sb, value);
  }

  static StringBuilder quote(StringBuilder sb, String s) {
    StringWriter w = new StringWriter();
    w.write('"');
    for (int i = 0; i < s.length(); i++) {
      char c = s.charAt(i);
      switch (c) {
        case '"' -> w.write("\\\"");
        case '\\' -> w.write("\\\\");
        case '\n' -> w.write("\\n");
        case '\r' -> w.write("\\r");
        case '\t' -> w.write("\\t");
        default -> {
          if (c < 0x20) {
            w.write(String.format("\\u%04x", (int) c));
          } else {
            w.write(c);
          }
        }
      }
    }
    w.write('"');
    return sb.append(w);
  }
}
