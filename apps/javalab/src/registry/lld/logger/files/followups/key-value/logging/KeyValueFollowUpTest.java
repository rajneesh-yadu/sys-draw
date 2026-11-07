package logging;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Follow-up: a key=value format for log shippers. */
class KeyValueFollowUpTest {

    private static final Instant T = Instant.parse("2026-03-04T09:00:00Z");

    @Test
    void formatsKeyValuePairs() {
        LogRecord r = new LogRecord(T, Level.WARN, "com.shop", "Low stock");

        assertEquals(
                "time=2026-03-04T09:00:00Z level=WARN logger=com.shop message=\"Low stock\"",
                new KeyValueFormatter().format(r));
    }

    @Test
    void escapesQuotesAndBackslashesInTheMessage() {
        LogRecord r = new LogRecord(T, Level.INFO, "app", "say \"hi\" \\o/");

        assertEquals(
                "time=2026-03-04T09:00:00Z level=INFO logger=app message=\"say \\\"hi\\\" \\\\o/\"",
                new KeyValueFormatter().format(r));
    }

    @Test
    void worksAsASinkFormat() {
        LoggerFactory factory = new LoggerFactory(Clock.fixed(T, ZoneOffset.UTC));
        List<String> lines = new ArrayList<>();
        factory.addSink(Level.INFO, lines::add, new KeyValueFormatter());

        factory.getLogger("app").info("Order {}", 7);

        assertEquals(List.of("time=2026-03-04T09:00:00Z level=INFO logger=app message=\"Order 7\""), lines);
    }
}
