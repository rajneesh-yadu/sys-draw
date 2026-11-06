package javalab.runner.http;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Semaphore;
import java.util.regex.Pattern;
import java.util.zip.GZIPOutputStream;
import javalab.runner.BadRequestException;
import javalab.runner.Json;
import javalab.runner.Limits;
import javalab.runner.Version;
import javalab.runner.bytecode.BytecodeService;
import javalab.runner.compile.CompileService;
import javalab.runner.junit.TestService;
import javalab.runner.trace.TraceService;

/**
 * The HTTP API on 127.0.0.1 (JDK HttpServer, no framework).
 *
 * <p>Safety: binds to the loopback address only, rejects non-loopback peers, rejects a
 * {@code Host} that isn't localhost (DNS rebinding) and any {@code Origin} that isn't a localhost
 * page, and only accepts JSON bodies (so a web page cannot post a plain form to it).
 */
public final class RunnerServer implements AutoCloseable {
  public static final int DEFAULT_PORT = 7071;
  static final int MAX_BODY = 16 << 20;
  /** Heavy requests (child JVMs) at a time; others wait. */
  static final int CONCURRENT_RUNS = 2;

  private static final Pattern LOCAL_ORIGIN =
      Pattern.compile("^https?://(localhost|127\\.0\\.0\\.1|\\[::1\\])(:\\d{1,5})?$");
  private static final Pattern LOCAL_HOST =
      Pattern.compile("^(localhost|127\\.0\\.0\\.1|\\[::1\\])(:\\d{1,5})?$");

  private final HttpServer server;
  private final ExecutorService pool;
  private final Semaphore runs = new Semaphore(CONCURRENT_RUNS, true);
  private final boolean quiet;

  public RunnerServer(int port, boolean quiet) throws IOException {
    this.quiet = quiet;
    server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), port), 0);
    pool = Executors.newFixedThreadPool(8, r -> {
      Thread t = new Thread(r, "runner-http");
      t.setDaemon(true);
      return t;
    });
    server.setExecutor(pool);
    server.createContext("/", this::handle);
  }

  public void start() {
    server.start();
  }

  /** The bound port (useful when started on port 0). */
  public int port() {
    return server.getAddress().getPort();
  }

  @Override
  public void close() {
    server.stop(0);
    pool.shutdownNow();
  }

  private void handle(HttpExchange ex) throws IOException {
    long t0 = System.nanoTime();
    int status = 500;
    try {
      status = route(ex);
    } catch (BadRequestException e) {
      status = send(ex, 400, error(e.getMessage()));
    } catch (JsonProcessingException e) {
      status = send(ex, 400, error("Body is not valid JSON for this endpoint: " + e.getOriginalMessage()));
    } catch (BodyTooLarge e) {
      status = send(ex, 413, error("Body is larger than " + (MAX_BODY >> 20) + " MB"));
    } catch (Exception e) {
      status = send(ex, 500, error(e.getClass().getSimpleName() + ": " + e.getMessage()));
    } finally {
      ex.close();
      if (!quiet) {
        System.out.printf(
            Locale.ROOT, "%s %s %d %d ms%n", ex.getRequestMethod(), ex.getRequestURI().getPath(),
            status, (System.nanoTime() - t0) / 1_000_000);
      }
    }
  }

  private int route(HttpExchange ex) throws Exception {
    InetAddress peer = ex.getRemoteAddress().getAddress();
    if (!peer.isLoopbackAddress()) {
      return send(ex, 403, error("The runner only accepts connections from this computer"));
    }
    Headers h = ex.getRequestHeaders();
    String host = h.getFirst("Host");
    if (host != null && !LOCAL_HOST.matcher(host.toLowerCase(Locale.ROOT)).matches()) {
      return send(ex, 403, error("Host must be localhost or 127.0.0.1"));
    }
    String origin = h.getFirst("Origin");
    if (origin != null) {
      if (!LOCAL_ORIGIN.matcher(origin.toLowerCase(Locale.ROOT)).matches()) {
        return send(ex, 403, error("Origin " + origin + " is not allowed"));
      }
      Headers r = ex.getResponseHeaders();
      r.set("Access-Control-Allow-Origin", origin);
      r.set("Vary", "Origin");
      r.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      r.set("Access-Control-Allow-Headers", "Content-Type");
      r.set("Access-Control-Allow-Private-Network", "true");
      r.set("Access-Control-Max-Age", "600");
    }
    String method = ex.getRequestMethod();
    if (method.equals("OPTIONS")) {
      ex.sendResponseHeaders(204, -1);
      return 204;
    }
    String path = ex.getRequestURI().getPath();
    if (path.equals("/health")) {
      if (!method.equals("GET")) {
        return send(ex, 405, error("Use GET"));
      }
      return send(ex, 200, health());
    }
    if (!(path.equals("/compile") || path.equals("/trace") || path.equals("/test")
        || path.equals("/bytecode"))) {
      return send(ex, 404, error("Unknown endpoint " + path));
    }
    if (!method.equals("POST")) {
      return send(ex, 405, error("Use POST"));
    }
    String type = h.getFirst("Content-Type");
    if (type == null || !type.toLowerCase(Locale.ROOT).startsWith("application/json")) {
      return send(ex, 415, error("Content-Type must be application/json"));
    }
    byte[] body = readBody(ex.getRequestBody());
    JsonNode result =
        switch (path) {
          case "/compile" ->
              CompileService.compile(Json.MAPPER.readValue(body, CompileService.Request.class));
          case "/trace" -> {
            TraceService.Request req = Json.MAPPER.readValue(body, TraceService.Request.class);
            yield heavy(() -> TraceService.trace(req));
          }
          case "/test" -> {
            TestService.Request req = Json.MAPPER.readValue(body, TestService.Request.class);
            yield heavy(() -> TestService.test(req));
          }
          default -> {
            BytecodeService.Request req = Json.MAPPER.readValue(body, BytecodeService.Request.class);
            yield BytecodeService.bytecode(req);
          }
        };
    return send(ex, 200, result);
  }

  private interface Job {
    JsonNode run() throws Exception;
  }

  private JsonNode heavy(Job job) throws Exception {
    runs.acquire();
    try {
      return job.run();
    } finally {
      runs.release();
    }
  }

  static ObjectNode health() {
    ObjectNode n = Json.object();
    n.put("name", Version.NAME);
    n.put("version", Version.VERSION);
    n.put("jdk", Runtime.version().toString());
    n.put("ready", true);
    var versions = n.putArray("javaVersions");
    for (int v : Version.JAVA_VERSIONS) {
      versions.add(v);
    }
    ObjectNode limits = n.putObject("limits");
    limits.put("timeoutMs", Limits.DEFAULT_TIMEOUT_MS);
    limits.put("maxSteps", Limits.DEFAULT_MAX_STEPS);
    limits.put("maxOutputBytes", Limits.DEFAULT_MAX_OUTPUT_BYTES);
    limits.put("heapMb", Limits.HEAP_MB);
    var endpoints = n.putArray("endpoints");
    for (String e : new String[] {"/health", "/compile", "/trace", "/test", "/bytecode"}) {
      endpoints.add(e);
    }
    return n;
  }

  private static ObjectNode error(String message) {
    ObjectNode n = Json.object();
    n.put("error", message == null ? "Unknown error" : message);
    return n;
  }

  private static final class BodyTooLarge extends IOException {
    private static final long serialVersionUID = 1L;
  }

  private static byte[] readBody(InputStream in) throws IOException {
    ByteArrayOutputStream out = new ByteArrayOutputStream();
    byte[] buf = new byte[64 * 1024];
    int n;
    while ((n = in.read(buf)) > 0) {
      out.write(buf, 0, n);
      if (out.size() > MAX_BODY) {
        throw new BodyTooLarge();
      }
    }
    return out.toByteArray();
  }

  private static int send(HttpExchange ex, int status, JsonNode body) throws IOException {
    byte[] bytes = Json.MAPPER.writeValueAsBytes(body);
    Headers r = ex.getResponseHeaders();
    r.set("Content-Type", "application/json; charset=utf-8");
    r.set("Cache-Control", "no-store");
    String accept = ex.getRequestHeaders().getFirst("Accept-Encoding");
    if (accept != null && accept.contains("gzip") && bytes.length > 8192) {
      r.set("Content-Encoding", "gzip");
      ex.sendResponseHeaders(status, 0);
      try (OutputStream o = new GZIPOutputStream(ex.getResponseBody())) {
        o.write(bytes);
      }
    } else {
      ex.sendResponseHeaders(status, bytes.length);
      try (OutputStream o = ex.getResponseBody()) {
        o.write(bytes);
      }
    }
    return status;
  }
}
