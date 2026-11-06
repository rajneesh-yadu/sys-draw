package javalab.runner;

import static javalab.runner.support.Support.file;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.io.IOException;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import javalab.runner.junit.TestService;
import javalab.runner.support.Support;
import org.junit.jupiter.api.Test;

class TestServiceTest {

  static final SourceFile LOT = file("parking/Lot.java", """
      package parking;

      public class Lot {
          private int free;

          public Lot(int spots) {
              free = spots;
          }

          public boolean park() {
              if (free == 0) {
                  return false;
              }
              free--;
              return true;
          }

          public int free() {
              return free;
          }
      }
      """);

  static final SourceFile VISIBLE = file("parking/LotTest.java", """
      package parking;

      import static org.junit.jupiter.api.Assertions.assertEquals;
      import static org.junit.jupiter.api.Assertions.assertTrue;

      import org.junit.jupiter.api.Disabled;
      import org.junit.jupiter.api.Test;

      class LotTest {
          @Test
          void parksACar() {
              Lot lot = new Lot(2);
              assertTrue(lot.park());
              assertEquals(1, lot.free());
          }

          @Test
          void wrongExpectation() {
              Lot lot = new Lot(1);
              lot.park();
              assertEquals(1, lot.free(), "free spots");
          }

          @Disabled
          @Test
          void notYet() {}
      }
      """);

  static final SourceFile HIDDEN = file("parking/LotHiddenTest.java", """
      package parking;

      import static org.junit.jupiter.api.Assertions.assertFalse;

      import org.junit.jupiter.api.Test;

      class LotHiddenTest {
          @Test
          void fullLotRefuses() {
              Lot lot = new Lot(0);
              assertFalse(lot.park());
          }

          @Test
          void crashes() {
              Object o = null;
              o.toString();
          }
      }
      """);

  static Map<String, JsonNode> byName(JsonNode res) {
    Map<String, JsonNode> m = new HashMap<>();
    res.get("results").forEach(r -> m.put(r.get("name").asText(), r));
    return m;
  }

  @Test
  void runsVisibleAndHiddenTestsWithStatuses() throws IOException {
    ObjectNode res =
        TestService.test(new TestService.Request(
            List.of(LOT), new TestService.Tests(List.of(VISIBLE), List.of(HIDDEN)), null, null, null, null));
    assertEquals("ok", res.get("outcome").asText(), res.toString());
    Map<String, JsonNode> r = byName(res);
    assertEquals(4, r.size(), r.keySet().toString()); // @Disabled is left out
    JsonNode pass = r.get("LotTest.parksACar()");
    assertEquals("pass", pass.get("status").asText());
    assertFalse(pass.get("hidden").asBoolean());
    assertTrue(pass.get("durationMs").asDouble() >= 0);
    JsonNode fail = r.get("LotTest.wrongExpectation()");
    assertEquals("fail", fail.get("status").asText());
    assertTrue(fail.get("message").asText().contains("expected: <1> but was: <0>"), fail.toString());
    assertTrue(fail.get("message").asText().contains("LotTest.java:21"), fail.toString());
    JsonNode hiddenPass = r.get("LotHiddenTest.fullLotRefuses()");
    assertEquals("pass", hiddenPass.get("status").asText());
    assertTrue(hiddenPass.get("hidden").asBoolean());
    JsonNode error = r.get("LotHiddenTest.crashes()");
    assertEquals("error", error.get("status").asText());
    assertTrue(error.get("message").asText().startsWith("java.lang.NullPointerException"), error.toString());
    assertEquals("parking.LotHiddenTest", error.get("className").asText());
    assertEquals("crashes", error.get("methodName").asText());
  }

  @Test
  void compileErrorsComeBackAsDiagnostics() throws IOException {
    SourceFile broken = file("parking/LotTest.java", "package parking;\nclass LotTest { void x() { new Lot(); } }\n");
    ObjectNode res =
        TestService.test(new TestService.Request(
            List.of(LOT), new TestService.Tests(List.of(broken), List.of()), null, null, null, null));
    assertEquals("compile-error", res.get("outcome").asText());
    assertEquals(0, res.get("results").size());
    JsonNode d = res.get("diagnostics").get(0);
    assertEquals("parking/LotTest.java", d.get("file").asText());
    assertEquals(2, d.get("line").asInt());
  }

  @Test
  void aHangingTestIsReportedAsTimedOut() throws IOException {
    SourceFile hang = file("parking/HangTest.java", """
        package parking;

        import org.junit.jupiter.api.Test;

        class HangTest {
            @Test
            void quick() {}

            @Test
            void spins() {
                while (true) {
                    Thread.onSpinWait();
                }
            }
        }
        """);
    ObjectNode res =
        TestService.test(new TestService.Request(
            List.of(), new TestService.Tests(List.of(hang), List.of()), null,
            new Limits.Input(3000L, null, null), null, null));
    assertEquals("timeout", res.get("outcome").asText());
    Map<String, JsonNode> r = byName(res);
    assertEquals(2, r.size(), res.toString());
    JsonNode spins = r.get("HangTest.spins()");
    assertEquals("error", spins.get("status").asText());
    assertTrue(spins.get("message").asText().contains("time limit"));
  }

  @Test
  void tracesOneFailingTest() throws IOException {
    ObjectNode res =
        TestService.test(new TestService.Request(
            List.of(LOT), new TestService.Tests(List.of(VISIBLE), List.of()), null, null,
            "parking.LotTest#wrongExpectation", null));
    JsonNode trace = res.get("trace");
    Support.assertValidTrace(trace);
    assertEquals("parking.LotTest", trace.get("mainClass").asText());
    assertEquals("exception", trace.get("outcome").asText());
    assertTrue(trace.at("/error/type").asText().endsWith("AssertionFailedError"), trace.get("error").toString());
    boolean sawPark = false;
    for (JsonNode s : trace.get("steps")) {
      if (s.get("event").asText().equals("call") && s.at("/frames/0/method").asText().equals("park")) {
        sawPark = true;
      }
    }
    assertTrue(sawPark, "the trace should step into Lot.park()");
  }
}
