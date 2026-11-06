package javalab.runner.support;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.fasterxml.jackson.databind.JsonNode;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.stream.Stream;
import javalab.runner.Json;
import javalab.runner.SourceFile;

/** Test helpers: fixture files, the committed Trace schema, JSON diffs. */
public final class Support {
  private Support() {}

  /** runner/src/test/resources (surefire runs in runner/). */
  public static Path resources() {
    String golden = System.getProperty("golden.dir");
    if (golden != null) {
      return Path.of(golden).getParent();
    }
    return Path.of("src", "test", "resources");
  }

  private static JsonSchema traceSchema;

  /** The Trace JSON Schema exported from apps/javalab (trace.schema.json). */
  public static synchronized JsonSchema traceSchema() {
    if (traceSchema == null) {
      try {
        traceSchema = new JsonSchema(Json.MAPPER.readTree(resources().resolve("trace.schema.json").toFile()));
      } catch (IOException e) {
        throw new UncheckedIOException(e);
      }
    }
    return traceSchema;
  }

  /** Fails with the first problems if the trace doesn't match the exported schema. */
  public static void assertValidTrace(JsonNode trace) {
    List<String> problems = traceSchema().validate(trace, 10);
    assertEquals(List.of(), problems, "trace does not match trace.schema.json");
  }

  /** Every .java file under {@code root}, with paths relative to it. */
  public static List<SourceFile> javaFiles(Path root) {
    try (Stream<Path> s = Files.walk(root)) {
      List<SourceFile> out = new ArrayList<>();
      for (Path p : s.filter(f -> f.toString().endsWith(".java")).sorted().toList()) {
        out.add(new SourceFile(root.relativize(p).toString().replace('\\', '/'), Files.readString(p)));
      }
      return out;
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  public static SourceFile file(String path, String content) {
    return new SourceFile(path, content);
  }

  /** JSON pointer of the first difference between two documents, or null if equal. */
  public static String firstDifference(JsonNode a, JsonNode b, String path) {
    if (a == null || b == null) {
      return a == b ? null : path + " (missing on one side)";
    }
    if (a.getNodeType() != b.getNodeType()) {
      return path + " (" + a.getNodeType() + " vs " + b.getNodeType() + ")";
    }
    if (a.isObject()) {
      for (Iterator<String> it = a.fieldNames(); it.hasNext(); ) {
        String k = it.next();
        String d = firstDifference(a.get(k), b.get(k), path + "/" + k);
        if (d != null) {
          return d;
        }
      }
      for (Iterator<String> it = b.fieldNames(); it.hasNext(); ) {
        String k = it.next();
        if (!a.has(k)) {
          return path + "/" + k + " (only in the new trace)";
        }
      }
      return null;
    }
    if (a.isArray()) {
      for (int i = 0; i < Math.min(a.size(), b.size()); i++) {
        String d = firstDifference(a.get(i), b.get(i), path + "/" + i);
        if (d != null) {
          return d;
        }
      }
      return a.size() == b.size() ? null : path + " (length " + a.size() + " vs " + b.size() + ")";
    }
    return a.equals(b) ? null : path + " (" + a + " vs " + b + ")";
  }
}
