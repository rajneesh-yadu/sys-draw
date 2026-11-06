package javalab.runner;

import java.io.IOException;
import java.io.InputStream;
import java.net.URISyntaxException;
import java.nio.file.FileVisitResult;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.SimpleFileVisitor;
import java.nio.file.attribute.BasicFileAttributes;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/** Shared plumbing for the child JVMs that run user code: work folders, class paths, launch. */
public final class ChildJvm {

  /**
   * Classes copied from the runner into each child's {@code boot} folder (JDK/JUnit deps only).
   * Anonymous and switch-map classes ({@code TestMain$1}, ...) are found by probing.
   */
  static final List<String> BOOT_CLASSES =
      List.of(
          "javalab/runner/child/TraceMain",
          "javalab/runner/child/TestMain",
          "javalab/runner/child/TestMain$Listener");

  /** Environment variables that would change how the child JVM starts. */
  private static final List<String> JVM_ENV =
      List.of("JAVA_TOOL_OPTIONS", "JDK_JAVA_OPTIONS", "_JAVA_OPTIONS", "CLASSPATH", "JAVA_OPTIONS");

  private ChildJvm() {}

  /** The {@code java} launcher of the JDK the runner itself runs on. */
  public static Path javaExecutable() {
    Path home = Path.of(System.getProperty("java.home"));
    Path exe = home.resolve("bin").resolve(isWindows() ? "java.exe" : "java");
    return exe;
  }

  static boolean isWindows() {
    return System.getProperty("os.name", "").toLowerCase().startsWith("win");
  }

  /** Common JVM options: small heap, quick start-up, UTF-8 everywhere, temp files in the work dir. */
  public static List<String> baseOptions(Path workDir) {
    return new ArrayList<>(
        List.of(
            "-Xmx" + Limits.HEAP_MB + "m",
            "-Xss2m",
            "-XX:+UseSerialGC",
            "-XX:TieredStopAtLevel=1",
            "-XX:-UsePerfData",
            "-Xshare:auto",
            "-Dfile.encoding=UTF-8",
            "-Dstdout.encoding=UTF-8",
            "-Dstderr.encoding=UTF-8",
            "-Duser.language=en",
            "-Djava.io.tmpdir=" + workDir.resolve("tmp")));
  }

  /** A process builder for {@code java <options> -cp <cp> <main> <args>} in the work dir. */
  public static ProcessBuilder builder(
      Path workDir, List<String> options, List<Path> classpath, String main, List<String> args) {
    List<String> cmd = new ArrayList<>();
    cmd.add(javaExecutable().toString());
    cmd.addAll(options);
    cmd.add("-cp");
    cmd.add(classpath.stream().map(Path::toString).collect(Collectors.joining(java.io.File.pathSeparator)));
    cmd.add(main);
    cmd.addAll(args);
    ProcessBuilder pb = new ProcessBuilder(cmd).directory(workDir.toFile());
    Map<String, String> env = pb.environment();
    JVM_ENV.forEach(env::remove);
    return pb;
  }

  /** Creates a fresh work folder with {@code classes/}, {@code boot/} and {@code tmp/}. */
  public static Path createWorkDir() throws IOException {
    Path dir = Files.createTempDirectory("javalab-run-");
    Files.createDirectories(dir.resolve("classes"));
    Files.createDirectories(dir.resolve("tmp"));
    writeBoot(dir.resolve("boot"));
    return dir;
  }

  /** Copies the child entry points out of the runner's class path into {@code dir}. */
  static void writeBoot(Path dir) throws IOException {
    for (String base : BOOT_CLASSES) {
      if (!copyResource(base + ".class", dir)) {
        throw new IllegalStateException("Runner is missing " + base);
      }
      for (int i = 1; i <= 20; i++) {
        copyResource(base + "$" + i + ".class", dir);
      }
    }
  }

  private static boolean copyResource(String name, Path dir) throws IOException {
    try (InputStream in = ChildJvm.class.getClassLoader().getResourceAsStream(name)) {
      if (in == null) {
        return false;
      }
      Path p = dir.resolve(name);
      Files.createDirectories(p.getParent());
      Files.copy(in, p);
      return true;
    }
  }

  /** Deletes a work folder and everything in it (best effort). */
  public static void deleteRecursively(Path dir) {
    if (dir == null || !Files.exists(dir)) {
      return;
    }
    try {
      Files.walkFileTree(
          dir,
          new SimpleFileVisitor<>() {
            @Override
            public FileVisitResult visitFile(Path file, BasicFileAttributes attrs) throws IOException {
              Files.deleteIfExists(file);
              return FileVisitResult.CONTINUE;
            }

            @Override
            public FileVisitResult postVisitDirectory(Path d, IOException exc) throws IOException {
              Files.deleteIfExists(d);
              return FileVisitResult.CONTINUE;
            }
          });
    } catch (IOException ignored) {
      // the OS cleans its temp folder eventually
    }
  }

  /** Kills a process and anything it started. */
  public static void kill(Process p) {
    if (p == null) {
      return;
    }
    p.descendants().forEach(ProcessHandle::destroyForcibly);
    p.destroyForcibly();
    try {
      p.waitFor(5, java.util.concurrent.TimeUnit.SECONDS);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    }
  }

  private static final String[] JUNIT_REQUIRED = {
    "org.junit.platform.launcher.core.LauncherFactory",
    "org.junit.platform.engine.TestEngine",
    "org.junit.platform.commons.util.ReflectionUtils",
    "org.junit.jupiter.api.Test",
    "org.junit.jupiter.engine.JupiterTestEngine",
    "org.opentest4j.AssertionFailedError",
  };
  private static final String[] JUNIT_OPTIONAL = {
    "org.apiguardian.api.API", "org.junit.jupiter.params.ParameterizedTest",
  };

  private static volatile List<Path> junitClasspath;

  /** The jars (or folders) that hold JUnit 5, found from the runner's own class path. */
  public static List<Path> junitClasspath() {
    List<Path> cached = junitClasspath;
    if (cached != null) {
      return cached;
    }
    Set<Path> out = new LinkedHashSet<>();
    for (String c : JUNIT_REQUIRED) {
      out.add(locationOf(c, true));
    }
    for (String c : JUNIT_OPTIONAL) {
      Path p = locationOf(c, false);
      if (p != null) {
        out.add(p);
      }
    }
    junitClasspath = List.copyOf(out);
    return junitClasspath;
  }

  private static Path locationOf(String className, boolean required) {
    try {
      Class<?> c = Class.forName(className, false, ChildJvm.class.getClassLoader());
      return Path.of(c.getProtectionDomain().getCodeSource().getLocation().toURI());
    } catch (ClassNotFoundException | URISyntaxException | NullPointerException e) {
      if (required) {
        throw new IllegalStateException("JUnit 5 is not on the runner's class path (" + className + ")");
      }
      return null;
    }
  }
}
