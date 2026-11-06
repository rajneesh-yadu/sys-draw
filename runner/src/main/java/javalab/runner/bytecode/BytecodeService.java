package javalab.runner.bytecode;

import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.io.IOException;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.spi.ToolProvider;
import javalab.runner.BadRequestException;
import javalab.runner.ChildJvm;
import javalab.runner.Json;
import javalab.runner.SourceFile;
import javalab.runner.Version;
import javalab.runner.compile.InMemoryCompiler;

/** POST /bytecode: compiles, then returns {@code javap -c -v -p} output per class. */
public final class BytecodeService {

  /** Body of POST /bytecode. {@code classes} optionally limits the output to some classes. */
  public record Request(List<SourceFile> files, Integer javaVersion, List<String> classes) {}

  private BytecodeService() {}

  public static ObjectNode bytecode(Request req) throws IOException {
    if (req == null) {
      throw new BadRequestException("Body must be a JSON object");
    }
    List<SourceFile> files = SourceFile.validate(req.files(), "files", true);
    InMemoryCompiler.Result r = InMemoryCompiler.compile(files, Version.release(req.javaVersion()), List.of());
    ObjectNode res = Json.object();
    res.put("ok", r.ok());
    res.set("diagnostics", Json.MAPPER.valueToTree(r.diagnostics()));
    ArrayNode out = res.putArray("classes");
    if (!r.ok()) {
      return res;
    }
    ToolProvider javap =
        ToolProvider.findFirst("javap")
            .orElseThrow(() -> new IllegalStateException("javap is not available (run the runner on a JDK)"));
    Path work = ChildJvm.createWorkDir();
    try {
      Path classes = work.resolve("classes");
      r.writeClasses(classes);
      for (Map.Entry<String, String> e : r.classToFile().entrySet()) {
        String cls = e.getKey();
        if (req.classes() != null && !req.classes().contains(cls)) {
          continue;
        }
        Path file = classes.resolve(cls.replace('.', '/') + ".class");
        StringWriter text = new StringWriter();
        StringWriter err = new StringWriter();
        int code;
        try (PrintWriter o = new PrintWriter(text); PrintWriter er = new PrintWriter(err)) {
          code = javap.run(o, er, "-c", "-v", "-p", file.toString());
        }
        ObjectNode c = out.addObject();
        c.put("className", cls);
        c.put("file", e.getValue());
        c.put("javap", code == 0 ? clean(text.toString()) : err.toString());
      }
      return res;
    } finally {
      ChildJvm.deleteRecursively(work);
    }
  }

  /** Drops javap's header lines that name the temp folder, its timestamp and checksum. */
  static String clean(String javap) {
    StringBuilder sb = new StringBuilder();
    for (String line : javap.split("\n", -1)) {
      String t = line.strip();
      if (t.startsWith("Classfile ") || t.startsWith("Last modified ")
          || t.startsWith("SHA-256 checksum ") || t.startsWith("MD5 checksum ")) {
        continue;
      }
      sb.append(line).append('\n');
    }
    return sb.toString().stripTrailing() + "\n";
  }
}
