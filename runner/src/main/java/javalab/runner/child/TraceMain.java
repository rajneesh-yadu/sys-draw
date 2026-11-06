package javalab.runner.child;

import java.io.FileDescriptor;
import java.io.FileOutputStream;
import java.io.PrintStream;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

/**
 * Entry point of a traced child JVM: {@code TraceMain <mainClass> [args...]}.
 *
 * <p>Runs in the child, so it uses the JDK only. It makes {@code System.out} and {@code System.err}
 * unbuffered (every print reaches the output file before the tracer's next event, so output is
 * attributed to the right step), then calls the user's {@code main}. An exception thrown by
 * {@code main} is rethrown with the reflection frames trimmed, so the JVM reports it exactly as a
 * plain {@code java Main} run would. The tracer excludes this package from all events.
 */
public final class TraceMain {
  private TraceMain() {}

  public static void main(String[] args) throws Throwable {
    System.setOut(new PrintStream(new FileOutputStream(FileDescriptor.out), true, StandardCharsets.UTF_8));
    System.setErr(new PrintStream(new FileOutputStream(FileDescriptor.err), true, StandardCharsets.UTF_8));
    if (args.length == 0) {
      throw new IllegalArgumentException("usage: TraceMain <mainClass> [args...]");
    }
    Class<?> cls = Class.forName(args[0], false, ClassLoader.getSystemClassLoader());
    Method main = cls.getDeclaredMethod("main", String[].class);
    if (!Modifier.isStatic(main.getModifiers())) {
      throw new NoSuchMethodException(args[0] + ".main(String[]) must be static");
    }
    main.setAccessible(true);
    try {
      main.invoke(null, (Object) Arrays.copyOfRange(args, 1, args.length));
    } catch (InvocationTargetException e) {
      Throwable t = e.getCause();
      trim(t);
      throw t;
    }
  }

  /** Drops the frames below the user's main (reflection and this class). */
  static void trim(Throwable t) {
    StackTraceElement[] st = t.getStackTrace();
    for (int i = 0; i < st.length; i++) {
      String c = st[i].getClassName();
      if (c.equals(TraceMain.class.getName())
          || c.startsWith("jdk.internal.reflect.")
          || c.startsWith("java.lang.reflect.")) {
        t.setStackTrace(Arrays.copyOf(st, i));
        return;
      }
    }
  }
}
