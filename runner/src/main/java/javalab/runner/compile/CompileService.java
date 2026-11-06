package javalab.runner.compile;

import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.List;
import javalab.runner.BadRequestException;
import javalab.runner.Json;
import javalab.runner.SourceFile;
import javalab.runner.Version;

/** POST /compile: in-memory compile, diagnostics only. */
public final class CompileService {

  /** Body of POST /compile. */
  public record Request(List<SourceFile> files, Integer javaVersion) {}

  private CompileService() {}

  public static ObjectNode compile(Request req) {
    if (req == null) {
      throw new BadRequestException("Body must be a JSON object");
    }
    List<SourceFile> files = SourceFile.validate(req.files(), "files", true);
    InMemoryCompiler.Result r = InMemoryCompiler.compile(files, Version.release(req.javaVersion()), List.of());
    ObjectNode res = Json.object();
    res.put("ok", r.ok());
    res.set("diagnostics", Json.MAPPER.valueToTree(r.diagnostics()));
    res.set("classes", Json.MAPPER.valueToTree(r.classToFile().keySet()));
    res.set("mainClasses", Json.MAPPER.valueToTree(r.ok() ? InMemoryCompiler.mainClasses(r) : List.of()));
    return res;
  }
}
