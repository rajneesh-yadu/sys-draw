package javalab.runner.trace;

import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.io.IOException;
import java.nio.file.Path;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;
import javalab.runner.BadRequestException;
import javalab.runner.ChildJvm;
import javalab.runner.Json;
import javalab.runner.Limits;
import javalab.runner.SourceFile;
import javalab.runner.Version;
import javalab.runner.compile.InMemoryCompiler;

/** POST /trace: compile, run under the tracer, return a {@code Trace}. */
public final class TraceService {

  /** Body of POST /trace. Only {@code files} is required. */
  public record Request(
      List<SourceFile> files,
      String mainClass,
      List<String> args,
      String stdin,
      Integer javaVersion,
      Limits.Input limits,
      List<String> renderHints) {}

  private static final Pattern FQN =
      Pattern.compile("^([a-z_][a-zA-Z0-9_]*\\.)*[A-Za-z_$][A-Za-z0-9_$]*$");

  private TraceService() {}

  public static ObjectNode trace(Request req) throws IOException {
    if (req == null) {
      throw new BadRequestException("Body must be a JSON object");
    }
    List<SourceFile> files = SourceFile.validate(req.files(), "files", true);
    int release = Version.release(req.javaVersion());
    Limits limits = Limits.from(req.limits());
    Set<String> hints = new LinkedHashSet<>(req.renderHints() == null ? List.of() : req.renderHints());
    List<String> args = req.args() == null ? List.of() : List.copyOf(req.args());
    if (req.mainClass() != null && !FQN.matcher(req.mainClass()).matches()) {
      throw new BadRequestException("mainClass must be a Java type name like \"pkg.Main\"");
    }

    InMemoryCompiler.Result compiled = InMemoryCompiler.compile(files, release, List.of());
    if (!compiled.ok()) {
      String main = req.mainClass() != null ? req.mainClass() : guessMainFromPaths(files);
      return compileErrorTrace(files, main, compiled);
    }
    List<String> mains = InMemoryCompiler.mainClasses(compiled);
    String main = req.mainClass();
    if (main == null) {
      if (mains.size() != 1) {
        throw new BadRequestException(
            mains.isEmpty()
                ? "No class has a static main(String[]) method"
                : "Several classes have main(): say which in \"mainClass\" (" + String.join(", ", mains) + ")");
      }
      main = mains.get(0);
    } else if (!compiled.classes().containsKey(main)) {
      throw new BadRequestException("Class \"" + main + "\" is not in the files");
    } else if (!mains.contains(main)) {
      throw new BadRequestException("Class \"" + main + "\" has no static main(String[]) method");
    }

    Path work = ChildJvm.createWorkDir();
    try {
      compiled.writeClasses(work.resolve("classes"));
      List<String> bootArgs = new java.util.ArrayList<>();
      bootArgs.add(main);
      bootArgs.addAll(args);
      TraceJob job =
          new TraceJob(
              work,
              files,
              main,
              "javalab.runner.child.TraceMain",
              bootArgs,
              List.of(),
              compiled.classToFile(),
              hints,
              req.stdin(),
              limits);
      return Tracer.trace(job);
    } finally {
      ChildJvm.deleteRecursively(work);
    }
  }

  /** {@code demo/Main.java} → {@code demo.Main}: the best guess when the code doesn't compile. */
  static String guessMainFromPaths(List<SourceFile> files) {
    for (SourceFile f : files) {
      if (f.content().contains("static void main")) {
        return pathToClass(f.path());
      }
    }
    return pathToClass(files.get(0).path());
  }

  static String pathToClass(String path) {
    return path.substring(0, path.length() - ".java".length()).replace('/', '.');
  }

  /** A trace with no steps whose error is the first compile error; stderr has them all. */
  public static ObjectNode compileErrorTrace(
      List<SourceFile> files, String mainClass, InMemoryCompiler.Result compiled) {
    ObjectNode t = Json.object();
    t.put("version", 1);
    t.put("source", "runner");
    ArrayNode fs = t.putArray("files");
    for (SourceFile f : files) {
      fs.addObject().put("path", f.path()).put("content", f.content());
    }
    t.put("mainClass", mainClass);
    t.putArray("steps");
    t.put("stdout", "");
    t.put("stderr", compiled.formatted());
    t.put("outcome", "compile-error");
    ObjectNode err = t.putObject("error");
    InMemoryCompiler.Diagnostic first =
        compiled.errors().isEmpty() ? null : compiled.errors().get(0);
    err.put("type", "CompileError");
    err.put("message", first == null ? "Compilation failed" : first.message());
    if (first != null && first.file() != null) {
      err.put("file", first.file());
      if (first.line() != null) {
        err.put("line", first.line());
      }
    }
    return t;
  }
}
