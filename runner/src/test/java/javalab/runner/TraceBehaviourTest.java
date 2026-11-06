package javalab.runner;

import static javalab.runner.support.Support.file;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Stream;
import javalab.runner.support.Support;
import javalab.runner.trace.TraceService;
import org.junit.jupiter.api.Test;

/** /trace behaviour beyond the golden fixtures: limits, threads, locks, hints, diffs. */
class TraceBehaviourTest {

  static ObjectNode trace(String mainClass, Limits.Input limits, List<String> hints, SourceFile... files)
      throws IOException {
    ObjectNode t =
        TraceService.trace(
            new TraceService.Request(List.of(files), mainClass, null, null, null, limits, hints));
    Support.assertValidTrace(t);
    return t;
  }

  static List<JsonNode> steps(JsonNode t) {
    List<JsonNode> out = new ArrayList<>();
    t.get("steps").forEach(out::add);
    return out;
  }

  @Test
  void compileErrorGivesAnEmptyTraceWithTheFirstError() throws IOException {
    ObjectNode t =
        trace(null, null, null,
            file("demo/Main.java", "package demo;\npublic class Main {\n  public static void main(String[] a) {\n    int x = \"no\";\n  }\n}\n"));
    assertEquals("compile-error", t.get("outcome").asText());
    assertEquals(0, t.get("steps").size());
    assertEquals("demo/Main.java", t.at("/error/file").asText());
    assertEquals(4, t.at("/error/line").asInt());
    assertTrue(t.get("stderr").asText().contains("demo/Main.java:4:"), t.get("stderr").asText());
  }

  @Test
  void stepLimitStopsWithSnapshotsEvery500StepsThatMatchReplay() throws IOException {
    ObjectNode t =
        trace("demo.Loop", new Limits.Input(null, 1200, null), null,
            file("demo/Loop.java", """
                package demo;

                public class Loop {
                    public static void main(String[] args) {
                        int[] counts = new int[3];
                        long i = 0;
                        while (true) {
                            counts[(int) (i % 3)]++;
                            i++;
                        }
                    }
                }
                """));
    assertEquals("step-limit", t.get("outcome").asText());
    assertEquals("StepLimit", t.at("/error/type").asText());
    assertEquals(1200, t.get("steps").size());
    List<JsonNode> steps = steps(t);
    for (int i = 0; i < steps.size(); i++) {
      assertEquals(i % 500 == 0, steps.get(i).path("snapshot").asBoolean(), "snapshot flag at " + i);
    }
    replayAndCompareSnapshots(t);
  }

  @Test
  void timeLimitStopsASleepingProgram() throws IOException {
    long t0 = System.nanoTime();
    ObjectNode t =
        trace("demo.Sleepy", new Limits.Input(1500L, null, null), null,
            file("demo/Sleepy.java", """
                package demo;

                public class Sleepy {
                    public static void main(String[] args) throws Exception {
                        System.out.println("going to sleep");
                        Thread.sleep(60_000);
                    }
                }
                """));
    long ms = (System.nanoTime() - t0) / 1_000_000;
    assertEquals("timeout", t.get("outcome").asText());
    assertEquals("Timeout", t.at("/error/type").asText());
    assertEquals("going to sleep\n", t.get("stdout").asText());
    assertTrue(ms < 15_000, "took " + ms + " ms");
  }

  @Test
  void outputLimitStopsAChattyProgram() throws IOException {
    ObjectNode t =
        trace("demo.Chatty", new Limits.Input(null, null, 1000), null,
            file("demo/Chatty.java", """
                package demo;

                public class Chatty {
                    public static void main(String[] args) {
                        for (int i = 0; ; i++) {
                            System.out.println("line number " + i);
                        }
                    }
                }
                """));
    assertEquals("step-limit", t.get("outcome").asText());
    assertEquals("OutputLimit", t.at("/error/type").asText());
    assertTrue(t.get("stdout").asText().length() <= 1000);
    assertTrue(t.get("stdout").asText().startsWith("line number 0\nline number 1\n"));
  }

  @Test
  void stdinAndOutputAreAttributedToSteps() throws IOException {
    ObjectNode t =
        TraceService.trace(
            new TraceService.Request(
                List.of(file("demo/Echo.java", """
                    package demo;

                    import java.util.Scanner;

                    public class Echo {
                        public static void main(String[] args) {
                            Scanner in = new Scanner(System.in);
                            String name = in.nextLine();
                            System.out.print("hello ");
                            System.out.println(name + " " + args[0]);
                        }
                    }
                    """)),
                "demo.Echo", List.of("!"), "Ada\n", null, null, null));
    Support.assertValidTrace(t);
    assertEquals("hello Ada !\n", t.get("stdout").asText());
    // "hello " (print, no newline) shows up on the step right after that line ran
    JsonNode first = steps(t).stream().filter(s -> s.has("stdoutAppend")).findFirst().orElseThrow();
    assertEquals("hello ", first.get("stdoutAppend").asText());
    assertEquals(10, first.get("line").asInt());
  }

  @Test
  void deadlockShowsTwoBlockedThreadsWaitingOnEachOther() throws IOException {
    ObjectNode t =
        trace("demo.Deadlock", new Limits.Input(4000L, null, null), null,
            file("demo/Deadlock.java", """
                package demo;

                public class Deadlock {
                    static final Object left = new Object();
                    static final Object right = new Object();

                    public static void main(String[] args) throws Exception {
                        Thread a = new Thread(() -> {
                            synchronized (left) {
                                pause();
                                synchronized (right) {
                                    System.out.println("a done");
                                }
                            }
                        }, "worker-a");
                        Thread b = new Thread(() -> {
                            synchronized (right) {
                                pause();
                                synchronized (left) {
                                    System.out.println("b done");
                                }
                            }
                        }, "worker-b");
                        a.start();
                        b.start();
                        a.join();
                    }

                    static void pause() {
                        try {
                            Thread.sleep(300);
                        } catch (InterruptedException e) {
                            Thread.currentThread().interrupt();
                        }
                    }
                }
                """));
    assertEquals("timeout", t.get("outcome").asText());
    // replay the thread list to the end
    JsonNode threads = null;
    for (JsonNode s : steps(t)) {
      if (s.has("threads")) {
        threads = s.get("threads");
      }
    }
    Map<String, JsonNode> byName = new HashMap<>();
    threads.forEach(th -> byName.put(th.get("name").asText(), th));
    JsonNode a = byName.get("worker-a");
    JsonNode b = byName.get("worker-b");
    assertEquals("BLOCKED", a.get("state").asText());
    assertEquals("BLOCKED", b.get("state").asText());
    assertEquals(b.get("holds").get(0).asText(), a.get("waitingOn").asText());
    assertEquals(a.get("holds").get(0).asText(), b.get("waitingOn").asText());
    assertEquals("WAITING", byName.get("main").get("state").asText());
    assertTrue(steps(t).stream().anyMatch(s -> s.get("event").asText().equals("lock-wait")));
    assertTrue(steps(t).stream().anyMatch(s -> s.get("event").asText().equals("lock-acquire")));
    replayAndCompareSnapshots(t);
  }

  @Test
  void workerThreadsStartRunAndEnd() throws IOException {
    ObjectNode t =
        trace("demo.Workers", null, null,
            file("demo/Workers.java", """
                package demo;

                public class Workers {
                    static int total;

                    static synchronized void add(int n) {
                        total += n;
                    }

                    public static void main(String[] args) throws InterruptedException {
                        Thread w = new Thread(() -> add(5), "adder");
                        w.start();
                        w.join();
                        add(1);
                        System.out.println(total);
                    }
                }
                """));
    assertEquals("ok", t.get("outcome").asText());
    assertEquals("6\n", t.get("stdout").asText());
    List<JsonNode> steps = steps(t);
    assertTrue(steps.stream().anyMatch(s -> s.get("event").asText().equals("thread-start") && s.get("threadId").asInt() == 2));
    assertTrue(steps.stream().anyMatch(s -> s.get("event").asText().equals("thread-end") && s.get("threadId").asInt() == 2));
    assertTrue(steps.stream().anyMatch(s -> s.get("event").asText().equals("call")
        && s.get("threadId").asInt() == 2 && s.path("frames").path(0).path("method").asText().equals("add")));
    // the synchronized static method locks the class object
    assertTrue(steps.stream().anyMatch(s -> s.get("event").asText().equals("lock-acquire")));
  }

  @Test
  void renderHintsSendJdkInternals() throws IOException {
    SourceFile f = file("demo/Buckets.java", """
        package demo;

        import java.util.HashMap;
        import java.util.Map;

        public class Buckets {
            public static void main(String[] args) {
                Map<String, Integer> m = new HashMap<>();
                m.put("one", 1);
                m.put("two", 2);
                System.out.println(m.size());
            }
        }
        """);
    ObjectNode summary = trace("demo.Buckets", null, null, f);
    ObjectNode internals = trace("demo.Buckets", null, List.of("java.util.HashMap"), f);
    JsonNode s = lastObjectOf(summary, "java.util.HashMap");
    JsonNode i = lastObjectOf(internals, "java.util.HashMap");
    assertTrue(s.at("/fields/one").isObject(), s.toString()); // entries keyed by key text
    assertFalse(s.at("/fields").has("table"));
    assertTrue(i.at("/fields/table").isObject(), i.toString()); // the real bucket array
    assertEquals("java.util.HashMap", i.get("renderHint").asText());
    assertTrue(i.at("/fields/size").isObject());
  }

  @Test
  void renderHintsReachDeepLinkedNodes() throws IOException {
    SourceFile f = file("demo/Chain.java", """
        package demo;

        import java.util.LinkedList;

        public class Chain {
            public static void main(String[] args) {
                LinkedList<Integer> list = new LinkedList<>();
                for (int i = 0; i < 40; i++) {
                    list.add(i);
                }
                System.out.println(list.size());
            }
        }
        """);
    ObjectNode t = trace("demo.Chain", null, List.of("java.util.LinkedList"), f);
    Map<String, JsonNode> heap = new HashMap<>();
    for (JsonNode s : t.get("steps")) {
      for (Iterator<Map.Entry<String, JsonNode>> it = s.path("heapChanges").fields(); it.hasNext(); ) {
        Map.Entry<String, JsonNode> e = it.next();
        heap.put(e.getKey(), e.getValue());
      }
    }
    long nodes = heap.values().stream()
        .filter(o -> !o.isNull() && o.get("cls").asText().equals("java.util.LinkedList$Node"))
        .filter(o -> o.at("/fields/item").isObject()) // expanded, not a stub
        .count();
    assertEquals(40, nodes);
  }

  @Test
  void workFoldersAreDeleted() throws IOException {
    Path tmp = Path.of(System.getProperty("java.io.tmpdir"));
    int before = countRunDirs(tmp);
    trace("demo.Hi", null, null,
        file("demo/Hi.java", "package demo;\npublic class Hi {\n  public static void main(String[] a) {\n    System.out.println(1);\n  }\n}\n"));
    assertTrue(countRunDirs(tmp) <= before, "a javalab-run-* folder was left behind");
  }

  private static int countRunDirs(Path tmp) throws IOException {
    try (Stream<Path> s = Files.list(tmp)) {
      return (int) s.filter(p -> p.getFileName().toString().startsWith("javalab-run-")).count();
    }
  }

  /** The last version of the first heap object of {@code cls} seen in the trace. */
  static JsonNode lastObjectOf(JsonNode trace, String cls) {
    JsonNode found = null;
    for (JsonNode s : trace.get("steps")) {
      for (Iterator<JsonNode> it = s.path("heapChanges").elements(); it.hasNext(); ) {
        JsonNode o = it.next();
        if (!o.isNull() && o.get("cls").asText().equals(cls)) {
          found = o;
        }
      }
    }
    if (found == null) {
      throw new AssertionError("no " + cls + " on the heap");
    }
    return found;
  }

  /**
   * Replays diffs like the player. A snapshot step holds the state <i>after</i> that step, so it
   * must keep every object the replay knows (objects are never dropped), the stacks of the other
   * threads unchanged, and the same objects wherever this step's thread could not have changed
   * them (strings and boxed values never change).
   */
  static void replayAndCompareSnapshots(JsonNode trace) {
    Map<String, JsonNode> heap = new TreeMap<>();
    Map<Integer, JsonNode> stacks = new TreeMap<>();
    int snapshots = 0;
    for (JsonNode s : trace.get("steps")) {
      if (s.path("snapshot").asBoolean()) {
        Map<String, JsonNode> sh = new TreeMap<>();
        s.get("heapChanges").fields().forEachRemaining(e -> sh.put(e.getKey(), e.getValue()));
        Map<Integer, JsonNode> ss = new TreeMap<>();
        s.get("stacks").forEach(st -> ss.put(st.get("threadId").asInt(), st.get("frames")));
        if (s.get("i").asInt() > 0) {
          snapshots++;
          assertTrue(sh.keySet().containsAll(heap.keySet()), "snapshot " + s.get("i") + " lost objects");
          for (Map.Entry<String, JsonNode> e : heap.entrySet()) {
            String kind = e.getValue().get("kind").asText();
            if (kind.equals("string") || kind.equals("boxed")) {
              assertEquals(e.getValue(), sh.get(e.getKey()), "immutable " + e.getKey());
            }
          }
          int tid = s.get("threadId").asInt();
          for (Map.Entry<Integer, JsonNode> e : stacks.entrySet()) {
            if (e.getKey() != tid) {
              assertEquals(e.getValue(), ss.get(e.getKey()), "stack of thread " + e.getKey());
            }
          }
        }
        heap = sh;
        stacks = ss;
        continue;
      }
      Map<String, JsonNode> h = heap;
      s.path("heapChanges").fields().forEachRemaining(e -> {
        if (e.getValue().isNull()) {
          h.remove(e.getKey());
        } else {
          h.put(e.getKey(), e.getValue());
        }
      });
      if (s.has("frames")) {
        stacks.put(s.get("threadId").asInt(), s.get("frames"));
      }
    }
    assertTrue(trace.get("steps").size() < 500 || snapshots > 0);
  }
}
