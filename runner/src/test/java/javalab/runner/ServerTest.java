package javalab.runner;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.JsonNode;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Socket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.zip.GZIPInputStream;
import javalab.runner.http.RunnerServer;
import javalab.runner.support.Support;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

/** The HTTP layer: routes, JSON, CORS and the localhost-only rules. */
class ServerTest {
  static RunnerServer server;
  static HttpClient http = HttpClient.newHttpClient();
  static String base;

  @BeforeAll
  static void start() throws IOException {
    server = new RunnerServer(0, true);
    server.start();
    base = "http://127.0.0.1:" + server.port();
  }

  @AfterAll
  static void stop() {
    server.close();
  }

  static HttpResponse<byte[]> send(HttpRequest.Builder b) throws IOException, InterruptedException {
    return http.send(b.build(), HttpResponse.BodyHandlers.ofByteArray());
  }

  static JsonNode json(HttpResponse<byte[]> r) throws IOException {
    InputStream in = new ByteArrayInputStream(r.body());
    if (r.headers().firstValue("Content-Encoding").orElse("").equals("gzip")) {
      in = new GZIPInputStream(in);
    }
    return Json.MAPPER.readTree(in);
  }

  static HttpRequest.Builder post(String path, String body) {
    return HttpRequest.newBuilder(URI.create(base + path))
        .header("Content-Type", "application/json")
        .POST(HttpRequest.BodyPublishers.ofString(body));
  }

  static final String HELLO =
      "{\"files\":[{\"path\":\"demo/Hello.java\",\"content\":\"package demo;\\npublic class Hello {\\n  public static void main(String[] a) {\\n    System.out.println(\\\"hi\\\");\\n  }\\n}\\n\"}]}";

  @Test
  void health() throws Exception {
    HttpResponse<byte[]> r = send(HttpRequest.newBuilder(URI.create(base + "/health")));
    assertEquals(200, r.statusCode());
    JsonNode h = json(r);
    assertEquals("javalab-runner", h.get("name").asText());
    assertTrue(h.get("ready").asBoolean());
    assertTrue(h.get("jdk").asText().startsWith("2"), h.toString());
    assertEquals(10000, h.at("/limits/timeoutMs").asInt());
  }

  @Test
  void traceOverHttpWithGzip() throws Exception {
    HttpResponse<byte[]> r = send(post("/trace", HELLO).header("Accept-Encoding", "gzip"));
    assertEquals(200, r.statusCode());
    JsonNode t = json(r);
    Support.assertValidTrace(t);
    assertEquals("hi\n", t.get("stdout").asText());
    assertEquals("demo.Hello", t.get("mainClass").asText());
  }

  @Test
  void compileOverHttp() throws Exception {
    JsonNode res = json(send(post("/compile", HELLO)));
    assertTrue(res.get("ok").asBoolean());
    assertEquals("[\"demo.Hello\"]", res.get("mainClasses").toString());
  }

  @Test
  void corsForLocalPagesOnly() throws Exception {
    HttpResponse<byte[]> ok = send(post("/compile", HELLO).header("Origin", "http://localhost:5173"));
    assertEquals(200, ok.statusCode());
    assertEquals("http://localhost:5173", ok.headers().firstValue("Access-Control-Allow-Origin").orElse(""));

    HttpResponse<byte[]> pre =
        send(HttpRequest.newBuilder(URI.create(base + "/trace"))
            .method("OPTIONS", HttpRequest.BodyPublishers.noBody())
            .header("Origin", "http://127.0.0.1:5173")
            .header("Access-Control-Request-Method", "POST"));
    assertEquals(204, pre.statusCode());
    assertTrue(pre.headers().firstValue("Access-Control-Allow-Methods").orElse("").contains("POST"));

    HttpResponse<byte[]> evil = send(post("/trace", HELLO).header("Origin", "https://evil.example"));
    assertEquals(403, evil.statusCode());
  }

  @Test
  void rejectsForeignHostHeader() throws Exception {
    // DNS rebinding: a page on evil.example resolving to 127.0.0.1 still sends its own Host
    try (Socket s = new Socket("127.0.0.1", server.port())) {
      OutputStream out = s.getOutputStream();
      out.write("GET /health HTTP/1.1\r\nHost: evil.example\r\nConnection: close\r\n\r\n".getBytes(StandardCharsets.US_ASCII));
      out.flush();
      String resp = new String(s.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
      assertTrue(resp.startsWith("HTTP/1.1 403"), resp);
    }
  }

  @Test
  void errors() throws Exception {
    assertEquals(404, send(HttpRequest.newBuilder(URI.create(base + "/nope"))).statusCode());
    assertEquals(405, send(HttpRequest.newBuilder(URI.create(base + "/trace"))).statusCode());
    HttpResponse<byte[]> text =
        send(HttpRequest.newBuilder(URI.create(base + "/trace"))
            .header("Content-Type", "text/plain")
            .POST(HttpRequest.BodyPublishers.ofString(HELLO)));
    assertEquals(415, text.statusCode());
    HttpResponse<byte[]> bad = send(post("/trace", "{not json"));
    assertEquals(400, bad.statusCode());
    assertTrue(json(bad).get("error").asText().contains("JSON"));
    HttpResponse<byte[]> noFiles = send(post("/trace", "{\"files\":[]}"));
    assertEquals(400, noFiles.statusCode());
    assertTrue(json(noFiles).get("error").asText().contains("at least one source file"));
    HttpResponse<byte[]> noMain = send(post("/trace",
        "{\"files\":[{\"path\":\"demo/A.java\",\"content\":\"package demo; class A {}\"}]}"));
    assertEquals(400, noMain.statusCode());
    assertTrue(json(noMain).get("error").asText().contains("main"));
  }
}
