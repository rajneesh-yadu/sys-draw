package logging;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class LoggerHiddenTest {

    private final List<String> lines = new ArrayList<>();
    private MovableClock clock;
    private LoggerFactory factory;

    @BeforeEach
    void setUp() {
        clock = new MovableClock(Instant.parse("2026-03-04T09:00:00Z"));
        factory = new LoggerFactory(clock);
        factory.addSink(Level.DEBUG, lines::add);
    }

    private static String line(String level, String logger, String message) {
        return "2026-03-04T09:00:00Z " + level + " " + logger + " - " + message;
    }

    @Test
    void theRootLevelIsInfo() {
        assertEquals(Level.INFO, factory.effectiveLevel(""));
        assertEquals(Level.INFO, factory.effectiveLevel("com.shop"));
        factory.getLogger("com.shop").debug("hidden");
        assertEquals(List.of(), lines);
    }

    @Test
    void aChildUsesItsParentsLevel() {
        factory.setLevel("com.shop", Level.DEBUG);

        factory.getLogger("com.shop.orders").debug("a");
        factory.getLogger("com.other").debug("b");

        assertEquals(List.of(line("DEBUG", "com.shop.orders", "a")), lines);
        assertEquals(Level.DEBUG, factory.effectiveLevel("com.shop.orders.items"));
    }

    @Test
    void itsOwnLevelWinsOverTheParents() {
        factory.setLevel("com.shop", Level.ERROR);
        factory.setLevel("com.shop.orders", Level.DEBUG);

        factory.getLogger("com.shop.orders").debug("a");
        factory.getLogger("com.shop.cart").warn("b");

        assertEquals(List.of(line("DEBUG", "com.shop.orders", "a")), lines);
    }

    @Test
    void aNamePrefixIsNotAParent() {
        factory.setLevel("com.sh", Level.DEBUG);

        factory.getLogger("com.shop").debug("a");

        assertEquals(List.of(), lines);
        assertEquals(Level.INFO, factory.effectiveLevel("com.shop"));
    }

    @Test
    void theRootLevelCanChange() {
        factory.setLevel("", Level.WARN);

        factory.getLogger("com.shop").info("a");
        factory.getLogger("com.shop").error("b");

        assertEquals(List.of(line("ERROR", "com.shop", "b")), lines);
    }

    @Test
    void levelChangesApplyToExistingLoggers() {
        Logger log = factory.getLogger("com.shop");
        assertFalse(log.isEnabled(Level.DEBUG));

        factory.setLevel("com", Level.DEBUG);

        assertTrue(log.isEnabled(Level.DEBUG));
        log.debug("now");
        assertEquals(List.of(line("DEBUG", "com.shop", "now")), lines);
    }

    @Test
    void eachSinkHasItsOwnMinimum() {
        List<String> errors = new ArrayList<>();
        factory.addSink(Level.ERROR, errors::add);
        Logger log = factory.getLogger("app");

        log.warn("w");
        log.error("e");

        assertEquals(List.of(line("WARN", "app", "w"), line("ERROR", "app", "e")), lines);
        assertEquals(List.of(line("ERROR", "app", "e")), errors);
    }

    @Test
    void eachSinkHasItsOwnFormat() {
        List<String> json = new ArrayList<>();
        factory.addSink(Level.INFO, json::add, new JsonFormatter());

        factory.getLogger("app").info("hi");

        assertEquals(List.of(line("INFO", "app", "hi")), lines);
        assertEquals(
                List.of("{\"time\":\"2026-03-04T09:00:00Z\",\"level\":\"INFO\",\"logger\":\"app\",\"message\":\"hi\"}"),
                json);
    }

    @Test
    void jsonEscapesQuotesBackslashesAndNewlines() {
        LogRecord r = new LogRecord(Instant.parse("2026-03-04T09:00:00Z"), Level.INFO, "app", "say \"hi\"\\\nbye");

        assertEquals(
                "{\"time\":\"2026-03-04T09:00:00Z\",\"level\":\"INFO\",\"logger\":\"app\",\"message\":\"say \\\"hi\\\"\\\\\\nbye\"}",
                new JsonFormatter().format(r));
    }

    @Test
    void thePlainFormatterCanBeUsedOnItsOwn() {
        LogRecord r = new LogRecord(Instant.parse("2026-03-04T10:15:30Z"), Level.WARN, "a.b", "m");
        assertEquals("2026-03-04T10:15:30Z WARN a.b - m", new PlainFormatter().format(r));
    }

    @Test
    void placeholdersWithMissingAndExtraArguments() {
        Logger log = factory.getLogger("app");
        log.info("{} and {}", "one");
        log.info("{}", "one", "two");
        log.info("value {}", (Object) null);
        log.info("no placeholders", 1);

        assertEquals(
                List.of(
                        line("INFO", "app", "one and {}"),
                        line("INFO", "app", "one"),
                        line("INFO", "app", "value null"),
                        line("INFO", "app", "no placeholders")),
                lines);
    }

    @Test
    void theTimeComesFromTheClock() {
        clock.advance(Duration.ofMinutes(5));
        factory.getLogger("app").info("later");

        assertEquals(List.of("2026-03-04T09:05:00Z INFO app - later"), lines);
    }

    @Test
    void sinksGetLinesInTheOrderTheyWereAdded() {
        List<String> order = new ArrayList<>();
        factory.addSink(Level.INFO, l -> order.add("second"));
        factory.addSink(Level.INFO, l -> order.add("third"));
        factory.addSink(Level.DEBUG, l -> order.add("fourth"));

        factory.getLogger("app").info("x");

        assertEquals(List.of("second", "third", "fourth"), order);
    }

    @Test
    void loggingWithNoSinksIsFine() {
        new LoggerFactory(clock).getLogger("app").error("nobody listens");
    }

    @Test
    void theRootLoggerHasTheEmptyName() {
        factory.getLogger("").info("root");
        assertEquals(List.of(line("INFO", "", "root")), lines);
    }

    static final class MovableClock extends Clock {
        private Instant now;

        MovableClock(Instant start) {
            this.now = start;
        }

        void advance(Duration d) {
            now = now.plus(d);
        }

        @Override
        public Instant instant() {
            return now;
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }
    }
}
