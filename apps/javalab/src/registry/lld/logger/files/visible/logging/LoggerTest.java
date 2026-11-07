package logging;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Visible tests: run them with Test. More (hidden) tests run when you score your design. */
class LoggerTest {

    private final List<String> lines = new ArrayList<>();
    private LoggerFactory factory;

    @BeforeEach
    void setUp() {
        factory = new LoggerFactory(Clock.fixed(Instant.parse("2026-03-04T09:00:00Z"), ZoneOffset.UTC));
        factory.addSink(Level.DEBUG, lines::add);
    }

    @Test
    void writesAPlainLine() {
        factory.getLogger("com.shop.orders").info("Order placed");

        assertEquals(List.of("2026-03-04T09:00:00Z INFO com.shop.orders - Order placed"), lines);
    }

    @Test
    void dropsMessagesBelowTheLevel() {
        Logger log = factory.getLogger("com.shop");
        log.debug("not shown");
        log.warn("shown");

        assertEquals(List.of("2026-03-04T09:00:00Z WARN com.shop - shown"), lines);
    }

    @Test
    void fillsPlaceholders() {
        factory.getLogger("com.shop").info("Order {} paid by {}", 42, "card");

        assertEquals(List.of("2026-03-04T09:00:00Z INFO com.shop - Order 42 paid by card"), lines);
    }

    @Test
    void theSameNameGivesTheSameLogger() {
        assertSame(factory.getLogger("com.shop"), factory.getLogger("com.shop"));
        assertEquals("com.shop", factory.getLogger("com.shop").name());
    }

    @Test
    void formatsJson() {
        LogRecord r = new LogRecord(Instant.parse("2026-03-04T09:00:00Z"), Level.ERROR, "com.shop", "Boom");

        assertEquals(
                "{\"time\":\"2026-03-04T09:00:00Z\",\"level\":\"ERROR\",\"logger\":\"com.shop\",\"message\":\"Boom\"}",
                new JsonFormatter().format(r));
    }
}
