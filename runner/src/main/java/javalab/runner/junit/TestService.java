package javalab.runner.junit;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import javalab.runner.BadRequestException;
import javalab.runner.ChildJvm;
import javalab.runner.Json;
import javalab.runner.Limits;
import javalab.runner.SourceFile;
import javalab.runner.Version;
import javalab.runner.compile.InMemoryCompiler;
import javalab.runner.trace.TraceJob;
import javalab.runner.trace.Tracer;

/**
 * POST /test: compiles code and JUnit 5 tests together, runs the tests with the JUnit Platform
 * launcher in a child JVM and returns one {@code TestResult} per test. Tests from
 * {@code tests.hidden} are flagged {@code hidden: true}. Optionally traces one test method.
 */
public final class TestService {

  /** Test files grouped by folder, as in an LLD problem's {@code tests}. */
  public record Tests(List<SourceFile> visible, List<SourceFile> hidden) {}

  /**
   * Body of POST /test.
   *
   * @param traceTest optional {@code pkg.ClassTest#method}: also return a trace of that test
   */
  public record Request(
      List<SourceFile> files,
      Tests tests,
      Integer javaVersion,
      Limits.Input limits,
      String traceTest,
      List<String> renderHints) {}

  private TestService() {}

  public static ObjectNode test(Request req) throws IOException {
    if (req == null) {
      throw new BadRequestException("Body must be a JSON object");
    }
    List<SourceFile> files = SourceFile.validate(req.files(), "files", false);
    Tests tests = req.tests() == null ? new Tests(List.of(), List.of()) : req.tests();
    List<SourceFile> visible = SourceFile.validate(tests.visible(), "tests.visible", false);
    List<SourceFile> hidden = SourceFile.validate(tests.hidden(), "tests.hidden", false);
    if (visible.isEmpty() && hidden.isEmpty()) {
      throw new BadRequestException("\"tests\" must have at least one file in \"visible\" or \"hidden\"");
    }
    List<SourceFile> all = new ArrayList<>(files);
    all.addAll(visible);
    all.addAll(hidden);
    SourceFile.validate(all, "files + tests", true); // duplicate paths across groups
    int release = Version.release(req.javaVersion());
    Limits limits = Limits.from(req.limits());

    List<Path> junit = ChildJvm.junitClasspath();
    InMemoryCompiler.Result compiled = InMemoryCompiler.compile(all, release, junit);
    ObjectNode res = Json.object();
    res.set("diagnostics", Json.MAPPER.valueToTree(compiled.diagnostics()));
    if (!compiled.ok()) {
      res.put("outcome", "compile-error");
      res.putArray("results");
      res.put("stdout", "");
      res.put("stderr", compiled.formatted());
      return res;
    }
    Set<String> hiddenPaths = new HashSet<>();
    hidden.forEach(f -> hiddenPaths.add(f.path()));
    Set<String> testPaths = new HashSet<>(hiddenPaths);
    visible.forEach(f -> testPaths.add(f.path()));
    List<String> testClasses = InMemoryCompiler.topLevelClassesOf(compiled, testPaths);
    Set<String> hiddenClasses = new HashSet<>(InMemoryCompiler.topLevelClassesOf(compiled, hiddenPaths));

    Path work = ChildJvm.createWorkDir();
    try {
      compiled.writeClasses(work.resolve("classes"));
      runTests(work, junit, testClasses, hiddenClasses, limits, res);
      if (req.traceTest() != null) {
        res.set("trace", traceOne(work, junit, all, compiled, req, limits));
      }
      return res;
    } finally {
      ChildJvm.deleteRecursively(work);
    }
  }

  private static void runTests(
      Path work,
      List<Path> junit,
      List<String> testClasses,
      Set<String> hiddenClasses,
      Limits limits,
      ObjectNode res)
      throws IOException {
    Path results = work.resolve("results.txt");
    List<String> args = new ArrayList<>(List.of("run", results.toString()));
    args.addAll(testClasses);
    List<Path> cp = new ArrayList<>(List.of(work.resolve("classes"), work.resolve("boot")));
    cp.addAll(junit);
    ProcessBuilder pb =
        ChildJvm.builder(work, ChildJvm.baseOptions(work), cp, "javalab.runner.child.TestMain", args);
    Path out = work.resolve("stdout.bin");
    Path err = work.resolve("stderr.bin");
    pb.redirectOutput(out.toFile()).redirectError(err.toFile());
    pb.redirectInput(ProcessBuilder.Redirect.from(emptyFile(work).toFile()));
    Process p = pb.start();
    boolean finished;
    try {
      finished = p.waitFor(limits.timeoutMs(), TimeUnit.MILLISECONDS);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      finished = false;
    } finally {
      ChildJvm.kill(p);
    }

    Map<String, ObjectNode> byId = new LinkedHashMap<>();
    Set<String> skipped = new HashSet<>();
    if (Files.exists(results)) {
      for (String line : Files.readAllLines(results, StandardCharsets.UTF_8)) {
        int tab = line.indexOf('\t');
        if (tab < 0) {
          continue; // a line cut off by the time limit
        }
        JsonNode n;
        try {
          n = Json.MAPPER.readTree(line.substring(tab + 1));
        } catch (IOException e) {
          continue;
        }
        String kind = line.substring(0, tab);
        String id = n.get("id").asText();
        if (kind.equals("S")) {
          skipped.add(id);
          continue;
        }
        ObjectNode r = byId.computeIfAbsent(id, k -> Json.object());
        String cls = n.path("cls").asText();
        String simple = cls.substring(cls.lastIndexOf('.') + 1).replace('$', '.');
        r.put("name", simple.isEmpty() ? n.path("name").asText() : simple + "." + n.path("name").asText());
        if (kind.equals("R")) {
          r.put("status", n.get("status").asText());
          if (n.hasNonNull("message")) {
            r.put("message", n.get("message").asText());
          }
          r.put("durationMs", n.path("durationMs").asDouble());
        }
        r.put("hidden", hiddenClasses.contains(topLevel(cls)));
        r.put("className", cls);
        r.put("methodName", n.path("method").asText());
      }
    }
    ArrayNode list = res.putArray("results");
    List<Map.Entry<String, ObjectNode>> ordered0 = new ArrayList<>(byId.entrySet());
    // visible tests first, each group in run order
    ordered0.sort(java.util.Comparator.comparing(e -> e.getValue().path("hidden").asBoolean()));
    for (Map.Entry<String, ObjectNode> e : ordered0) {
      if (skipped.contains(e.getKey())) {
        continue;
      }
      ObjectNode r = e.getValue();
      if (!r.has("status")) {
        r.put("status", "error");
        r.put("message", "Did not finish within " + limits.timeoutMs() / 1000.0 + " s (time limit)");
        r.put("durationMs", 0);
      }
      ObjectNode ordered = list.addObject();
      for (String k : List.of("name", "status", "message", "hidden", "durationMs", "className", "methodName")) {
        if (r.has(k)) {
          ordered.set(k, r.get(k));
        }
      }
    }
    res.put("outcome", finished ? "ok" : "timeout");
    res.put("stdout", readCapped(out, limits.maxOutputBytes()));
    res.put("stderr", readCapped(err, limits.maxOutputBytes()));
  }

  private static ObjectNode traceOne(
      Path work,
      List<Path> junit,
      List<SourceFile> files,
      InMemoryCompiler.Result compiled,
      Request req,
      Limits limits)
      throws IOException {
    String[] parts = req.traceTest().split("#", 2);
    if (parts.length != 2 || parts[1].isEmpty() || !compiled.classes().containsKey(parts[0])) {
      throw new BadRequestException("traceTest must be \"pkg.ClassTest#method\" naming a compiled test class");
    }
    Set<String> hints = new java.util.LinkedHashSet<>(req.renderHints() == null ? List.of() : req.renderHints());
    TraceJob job =
        new TraceJob(
            work,
            files,
            parts[0],
            "javalab.runner.child.TestMain",
            List.of("single", req.traceTest()),
            junit,
            compiled.classToFile(),
            hints,
            "",
            limits);
    return Tracer.trace(job);
  }

  private static String topLevel(String cls) {
    int d = cls.indexOf('$');
    return d < 0 ? cls : cls.substring(0, d);
  }

  private static Path emptyFile(Path work) throws IOException {
    Path p = work.resolve("stdin.txt");
    if (!Files.exists(p)) {
      Files.writeString(p, "");
    }
    return p;
  }

  private static String readCapped(Path file, int max) throws IOException {
    if (!Files.exists(file)) {
      return "";
    }
    byte[] b = Files.readAllBytes(file);
    String s = new String(b, 0, Math.min(b.length, max), StandardCharsets.UTF_8);
    return b.length > max ? s + "\n[output truncated]\n" : s;
  }
}
