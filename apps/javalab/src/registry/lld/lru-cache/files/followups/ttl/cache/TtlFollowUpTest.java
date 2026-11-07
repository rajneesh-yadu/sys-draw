package cache;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Follow-up: entries expire a fixed time after they were put. */
class TtlFollowUpTest {

    private MovableClock clock;
    private LruCache<String, Integer> cache;

    @BeforeEach
    void setUp() {
        clock = new MovableClock(Instant.parse("2026-03-04T09:00:00Z"));
        cache = new LruCache<>(3, Duration.ofSeconds(10), clock);
    }

    @Test
    void anEntryExpiresAfterItsTtl() {
        cache.put("a", 1);
        clock.advance(Duration.ofSeconds(9));
        assertEquals(Optional.of(1), cache.get("a"));

        clock.advance(Duration.ofSeconds(1));
        assertEquals(Optional.empty(), cache.get("a"));
        assertEquals(new CacheStats(1, 1, 0), cache.stats());
    }

    @Test
    void getDoesNotExtendTheTtlButPutDoes() {
        cache.put("a", 1);
        cache.put("b", 2);
        clock.advance(Duration.ofSeconds(6));
        cache.get("a");
        cache.put("b", 20);
        clock.advance(Duration.ofSeconds(6));

        assertEquals(Optional.empty(), cache.get("a"));
        assertEquals(Optional.of(20), cache.get("b"));
    }

    @Test
    void expiredEntriesDoNotCount() {
        cache.put("a", 1);
        clock.advance(Duration.ofSeconds(5));
        cache.put("b", 2);
        clock.advance(Duration.ofSeconds(6));

        assertEquals(1, cache.size());
        assertEquals(List.of("b"), cache.keysMostRecentFirst());
    }

    @Test
    void expiredEntriesMakeRoomBeforeAnythingIsEvicted() {
        cache.put("a", 1);
        clock.advance(Duration.ofSeconds(1));
        cache.put("b", 2);
        cache.put("c", 3);
        cache.get("a");
        clock.advance(Duration.ofMillis(9_500)); // a has expired; b and c have not

        cache.put("d", 4);

        assertEquals(List.of("d", "c", "b"), cache.keysMostRecentFirst());
        assertEquals(0, cache.stats().evictions());
    }

    @Test
    void withoutExpiryItIsAPlainLruCache() {
        LruCache<String, Integer> plain = new LruCache<>(2);
        plain.put("a", 1);
        clock.advance(Duration.ofDays(365));
        assertEquals(Optional.of(1), plain.get("a"));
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
