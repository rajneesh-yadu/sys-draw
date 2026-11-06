package javalab.runner;

import javalab.runner.http.RunnerServer;

/** {@code java -jar javalab-runner.jar [--port 7071] [--quiet]} */
public final class RunnerMain {
  private RunnerMain() {}

  public static void main(String[] args) throws Exception {
    int port = RunnerServer.DEFAULT_PORT;
    boolean quiet = false;
    for (int i = 0; i < args.length; i++) {
      switch (args[i]) {
        case "--port" -> port = Integer.parseInt(args[++i]);
        case "--quiet" -> quiet = true;
        case "--help", "-h" -> {
          System.out.println("usage: javalab-runner [--port N] [--quiet]");
          return;
        }
        default -> {
          System.err.println("Unknown option " + args[i]);
          System.exit(2);
        }
      }
    }
    if (Runtime.version().feature() < 21) {
      System.err.println("The JavaLab runner needs JDK 21 or newer (this is " + Runtime.version() + ")");
      System.exit(1);
    }
    if (javax.tools.ToolProvider.getSystemJavaCompiler() == null) {
      System.err.println("The JavaLab runner needs a JDK (with javac), not a JRE");
      System.exit(1);
    }
    RunnerServer server = new RunnerServer(port, quiet);
    server.start();
    Runtime.getRuntime().addShutdownHook(new Thread(server::close));
    System.out.printf(
        "%s %s listening on http://127.0.0.1:%d (JDK %s)%n",
        Version.NAME, Version.VERSION, server.port(), Runtime.version());
  }
}
