package javalab.runner.compile;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.IdentityHashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import javalab.runner.SourceFile;
import javax.tools.DiagnosticCollector;
import javax.tools.FileObject;
import javax.tools.ForwardingJavaFileManager;
import javax.tools.JavaCompiler;
import javax.tools.JavaFileManager;
import javax.tools.JavaFileObject;
import javax.tools.SimpleJavaFileObject;
import javax.tools.StandardJavaFileManager;
import javax.tools.StandardLocation;
import javax.tools.ToolProvider;

/**
 * Compiles source files in memory with {@code javax.tools.JavaCompiler}: sources come from the
 * request, class files go to a map. Always compiles with debug info ({@code -g}) so the tracer
 * can read local variables, and with an explicit class path so user code never sees the runner's
 * own libraries.
 */
public final class InMemoryCompiler {

  /** A compiler message. Lines and columns are 1-based; positions are absent for global errors. */
  public record Diagnostic(
      String file,
      Integer line,
      Integer column,
      Integer endLine,
      Integer endColumn,
      String severity,
      String message,
      String code) {

    /** {@code demo/Main.java:3:9: error: ';' expected} */
    public String format() {
      StringBuilder sb = new StringBuilder();
      if (file != null) {
        sb.append(file);
        if (line != null) {
          sb.append(':').append(line);
          if (column != null) {
            sb.append(':').append(column);
          }
        }
        sb.append(": ");
      }
      return sb.append(severity).append(": ").append(message).toString();
    }
  }

  /**
   * @param classes binary class name ({@code demo.Main$Inner}) to class file bytes
   * @param classToFile binary class name to the source path it came from
   */
  public record Result(
      boolean ok,
      List<Diagnostic> diagnostics,
      Map<String, byte[]> classes,
      Map<String, String> classToFile) {

    public List<Diagnostic> errors() {
      return diagnostics.stream().filter(d -> d.severity().equals("error")).toList();
    }

    /** All diagnostics as javac-style text (used as a compile-error trace's stderr). */
    public String formatted() {
      StringBuilder sb = new StringBuilder();
      for (Diagnostic d : diagnostics) {
        sb.append(d.format()).append('\n');
      }
      return sb.toString();
    }

    /** Writes every class file under {@code dir} (package folders). */
    public void writeClasses(Path dir) throws IOException {
      for (Map.Entry<String, byte[]> e : classes.entrySet()) {
        Path p = dir.resolve(e.getKey().replace('.', '/') + ".class");
        Files.createDirectories(p.getParent() == null ? dir : p.getParent());
        Files.write(p, e.getValue());
      }
    }
  }

  private static final List<String> LINT =
      List.of("-Xlint:all,-serial,-processing,-options,-classfile,-path,-this-escape");

  private InMemoryCompiler() {}

  /** Compiles {@code files} for Java {@code release} against {@code classpath} (may be empty). */
  public static Result compile(List<SourceFile> files, int release, List<Path> classpath) {
    JavaCompiler javac = ToolProvider.getSystemJavaCompiler();
    if (javac == null) {
      throw new IllegalStateException("No Java compiler: run the runner with a JDK, not a JRE");
    }
    DiagnosticCollector<JavaFileObject> collector = new DiagnosticCollector<>();
    Map<String, byte[]> classes = new TreeMap<>();
    Map<String, String> classToFile = new TreeMap<>();
    Map<JavaFileObject, SourceFile> sources = new IdentityHashMap<>();
    List<JavaFileObject> units = new ArrayList<>();
    for (SourceFile f : files) {
      JavaFileObject unit = new Source(f);
      sources.put(unit, f);
      units.add(unit);
    }

    try (StandardJavaFileManager std =
        javac.getStandardFileManager(collector, Locale.ENGLISH, StandardCharsets.UTF_8)) {
      std.setLocationFromPaths(StandardLocation.CLASS_PATH, classpath);
      JavaFileManager fm =
          new ForwardingJavaFileManager<>(std) {
            @Override
            public JavaFileObject getJavaFileForOutput(
                Location location, String className, JavaFileObject.Kind kind, FileObject sibling) {
              SourceFile src = sibling instanceof JavaFileObject j ? sources.get(j) : null;
              if (src != null) {
                classToFile.put(className, src.path());
              }
              return new ClassOutput(className, classes);
            }

            @Override
            public boolean isSameFile(FileObject a, FileObject b) {
              return a == b || super.isSameFile(a, b);
            }
          };
      List<String> options = new ArrayList<>();
      options.addAll(List.of("--release", String.valueOf(release)));
      options.addAll(List.of("-g", "-parameters", "-proc:none", "-encoding", "UTF-8"));
      options.addAll(List.of("-Xmaxerrs", "200", "-Xmaxwarns", "200"));
      options.addAll(LINT);
      boolean ok = javac.getTask(null, fm, collector, options, null, units).call();

      List<Diagnostic> diagnostics = new ArrayList<>();
      for (javax.tools.Diagnostic<? extends JavaFileObject> d : collector.getDiagnostics()) {
        SourceFile src = d.getSource() == null ? null : sources.get(d.getSource());
        String severity =
            switch (d.getKind()) {
              case ERROR -> "error";
              case WARNING, MANDATORY_WARNING -> "warning";
              default -> "info";
            };
        if (src == null && !severity.equals("error")) {
          continue; // "Note: Recompile with -Xlint..." and similar global notes
        }
        Integer line = d.getLineNumber() > 0 ? (int) d.getLineNumber() : null;
        Integer col = d.getColumnNumber() > 0 ? (int) d.getColumnNumber() : null;
        Integer endLine = null;
        Integer endCol = null;
        if (src != null && d.getEndPosition() >= 0 && d.getEndPosition() >= d.getStartPosition()) {
          int[] lc = lineCol(src.content(), (int) d.getEndPosition());
          endLine = lc[0];
          endCol = lc[1];
        }
        diagnostics.add(
            new Diagnostic(
                src == null ? null : src.path(),
                line,
                col,
                endLine,
                endCol,
                severity,
                d.getMessage(Locale.ENGLISH),
                d.getCode()));
      }
      diagnostics.sort(
          Comparator.comparing((Diagnostic d) -> d.file() == null ? "" : d.file())
              .thenComparing(d -> d.line() == null ? 0 : d.line())
              .thenComparing(d -> d.column() == null ? 0 : d.column()));
      return new Result(
          ok, List.copyOf(diagnostics), ok ? classes : Map.of(), ok ? classToFile : Map.of());
    } catch (IOException e) {
      throw new IllegalStateException("Compiler file manager failed: " + e.getMessage(), e);
    }
  }

  /** 1-based line and column of a character offset. */
  static int[] lineCol(String text, int offset) {
    int line = 1;
    int col = 1;
    int end = Math.min(offset, text.length());
    for (int i = 0; i < end; i++) {
      if (text.charAt(i) == '\n') {
        line++;
        col = 1;
      } else {
        col++;
      }
    }
    return new int[] {line, col};
  }

  /** Top-level classes (no {@code $}) compiled from the given source paths. */
  public static List<String> topLevelClassesOf(Result r, java.util.Collection<String> paths) {
    List<String> out = new ArrayList<>();
    for (Map.Entry<String, String> e : r.classToFile().entrySet()) {
      if (paths.contains(e.getValue()) && !e.getKey().contains("$")) {
        out.add(e.getKey());
      }
    }
    return out;
  }

  /** Classes that declare {@code public static void main(String[])}, in name order. */
  public static List<String> mainClasses(Result r) {
    Map<String, Boolean> found = new LinkedHashMap<>();
    try {
      ClassLoader loader = new BytesClassLoader(r.classes());
      for (String name : r.classes().keySet()) {
        try {
          Class<?> c = Class.forName(name, false, loader);
          var m = c.getDeclaredMethod("main", String[].class);
          if (java.lang.reflect.Modifier.isStatic(m.getModifiers())
              && m.getReturnType() == void.class) {
            found.put(name, true);
          }
        } catch (NoSuchMethodException | LinkageError | ClassNotFoundException ignored) {
          // no main, or the class can't be linked in isolation
        }
      }
    } catch (RuntimeException ignored) {
      // best effort only
    }
    return List.copyOf(found.keySet());
  }

  /** Loads the compiled classes without initialising them (never runs user code). */
  static final class BytesClassLoader extends ClassLoader {
    private final Map<String, byte[]> classes;

    BytesClassLoader(Map<String, byte[]> classes) {
      super(ClassLoader.getPlatformClassLoader());
      this.classes = classes;
    }

    @Override
    protected Class<?> findClass(String name) throws ClassNotFoundException {
      byte[] b = classes.get(name);
      if (b == null) {
        throw new ClassNotFoundException(name);
      }
      return defineClass(name, b, 0, b.length);
    }
  }

  private static final class Source extends SimpleJavaFileObject {
    private final String content;

    Source(SourceFile f) {
      super(URI.create("string:///" + f.path()), Kind.SOURCE);
      this.content = f.content();
    }

    @Override
    public CharSequence getCharContent(boolean ignoreEncodingErrors) {
      return content;
    }
  }

  private static final class ClassOutput extends SimpleJavaFileObject {
    private final String className;
    private final Map<String, byte[]> sink;

    ClassOutput(String className, Map<String, byte[]> sink) {
      super(URI.create("mem:///" + className.replace('.', '/') + ".class"), Kind.CLASS);
      this.className = className;
      this.sink = sink;
    }

    @Override
    public OutputStream openOutputStream() {
      return new ByteArrayOutputStream() {
        @Override
        public void close() throws IOException {
          super.close();
          sink.put(className, toByteArray());
        }
      };
    }
  }
}
