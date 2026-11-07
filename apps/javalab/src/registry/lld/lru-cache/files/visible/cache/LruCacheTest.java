package cache;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

/** Visible tests: run them with Test. More (hidden) tests run when you score your design. */
class LruCacheTest {

    @Test
    void getReturnsWhatWasPut() {
        LruCache<String, Integer> cache = new LruCache<>(2);
        cache.put("a", 1);

        assertEquals(Optional.of(1), cache.get("a"));
        assertEquals(1, cache.size());
    }

    @Test
    void aMissIsEmpty() {
        LruCache<String, Integer> cache = new LruCache<>(2);
        assertEquals(Optional.empty(), cache.get("nope"));
    }

    @Test
    void evictsTheLeastRecentlyUsed() {
        LruCache<String, Integer> cache = new LruCache<>(2);
        cache.put("a", 1);
        cache.put("b", 2);
        cache.put("c", 3);

        assertEquals(Optional.empty(), cache.get("a"));
        assertEquals(List.of("c", "b"), cache.keysMostRecentFirst());
    }

    @Test
    void getMakesAnEntryRecent() {
        LruCache<String, Integer> cache = new LruCache<>(2);
        cache.put("a", 1);
        cache.put("b", 2);
        cache.get("a");
        cache.put("c", 3);

        assertEquals(List.of("c", "a"), cache.keysMostRecentFirst());
    }

    @Test
    void updatingAKeyEvictsNothing() {
        LruCache<String, Integer> cache = new LruCache<>(2);
        cache.put("a", 1);
        cache.put("b", 2);
        cache.put("a", 10);

        assertEquals(Optional.of(10), cache.get("a"));
        assertEquals(2, cache.size());
        assertEquals(0, cache.stats().evictions());
    }
}
