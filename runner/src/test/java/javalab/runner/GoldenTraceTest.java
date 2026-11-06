package javalab.runner;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Stream;
import javalab.runner.support.Support;
import javalab.runner.trace.TraceService;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestFactory;

/**
 * Golden traces: each folder in src/test/resources/golden has {@code files/} (Java sources),
 * {@code meta.json} ({@code mainClass}, optional {@code renderHints}, {@code stdin}) and the
 * committed {@code trace.json}. A fresh trace must match the committed one exactly, so runner
 * changes can't silently change what lessons show. After an intended change, re-record with
 * {@code mvn test -Dgolden.update=true} and review the diff.
 */
class GoldenTraceTest {

  static Path goldenDir() {
    return Support.resources().resolve("golden");
  }

  @TestFactory
  Stream<DynamicTest> goldenTraces() throws IOException {
    List<Path> dirs;
    try (Stream<Path> s = Files.list(goldenDir())) {
      dirs = s.filter(Files::isDirectory).sorted().toList();
    }
    assertTrue(dirs.size() >= 5, "expected at least 5 golden fixtures");
    List<DynamicTest> tests = new ArrayList<>();
    for (Path dir : dirs) {
      tests.add(DynamicTest.dynamicTest(dir.getFileName().toString(), () -> check(dir)));
    }
    return tests.stream();
  }

  private static void check(Path dir) throws IOException {
    JsonNode meta = Json.MAPPER.readTree(dir.resolve("meta.json").toFile());
    List<String> hints = new ArrayList<>();
    meta.path("renderHints").forEach(h -> hints.add(h.asText()));
    ObjectNode trace =
        TraceService.trace(
            new TraceService.Request(
                Support.javaFiles(dir.resolve("files")),
                meta.get("mainClass").asText(),
                null,
                meta.path("stdin").isMissingNode() ? null : meta.get("stdin").asText(),
                null,
                null,
                hints));
    Support.assertValidTrace(trace);
    assertTrue(trace.get("steps").size() > 5, "a golden trace should have steps");

    Path golden = dir.resolve("trace.json");
    if (Boolean.getBoolean("golden.update") || !Files.exists(golden)) {
      Files.writeString(golden, Json.MAPPER.writerWithDefaultPrettyPrinter().writeValueAsString(trace) + "\n");
      if (!Boolean.getBoolean("golden.update")) {
        throw new AssertionError("Recorded missing golden " + golden + ": review and commit it");
      }
      return;
    }
    JsonNode expected = Json.MAPPER.readTree(golden.toFile());
    JsonNode actual = Json.MAPPER.readTree(Json.MAPPER.writeValueAsBytes(trace)); // same number types
    String diff = Support.firstDifference(expected, actual, "");
    assertNull(diff, "trace differs from " + golden + " at " + diff
        + " (re-record with mvn test -Dgolden.update=true if the change is intended)");
    assertEquals(expected, actual);
  }
}
