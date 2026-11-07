package cache;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTimeoutPreemptively;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class LruCacheHiddenTest {

    @Test
    void capacityMustBePositive() {
        assertThrows(IllegalArgumentException.class, () -> new LruCache<String, String>(0));
        assertThrows(IllegalArgumentException.class, () -> new LruCache<String, String>(-3));
        assertEquals(5, new LruCache<String, String>(5).capacity());
    }

    @Test
    void nullKeysAndValuesAreRefused() {
        LruCache<String, String> cache = new LruCache<>(2);
        assertThrows(NullPointerException.class, () -> cache.put(null, "x"));
        assertThrows(NullPointerException.class, () -> cache.put("x", null));
        assertEquals(0, cache.size());
    }

    @Test
    void aCacheOfOneKeepsTheLastKey() {
        LruCache<Integer, String> cache = new LruCache<>(1);
        cache.put(1, "one");
        cache.put(2, "two");

        assertEquals(Optional.empty(), cache.get(1));
        assertEquals(Optional.of("two"), cache.get(2));
        assertEquals(List.of(2), cache.keysMostRecentFirst());
    }

    @Test
    void theOrderFollowsEveryUse() {
        LruCache<String, Integer> cache = new LruCache<>(4);
        cache.put("a", 1);
        cache.put("b", 2);
        cache.put("c", 3);
        cache.get("a");
        cache.put("b", 20);
        cache.put("d", 4);

        assertEquals(List.of("d", "b", "a", "c"), cache.keysMostRecentFirst());
        cache.put("e", 5);
        assertEquals(List.of("e", "d", "b", "a"), cache.keysMostRecentFirst());
    }

    @Test
    void puttingAnExistingKeyMakesItRecent() {
        LruCache<String, Integer> cache = new LruCache<>(2);
        cache.put("a", 1);
        cache.put("b", 2);
        cache.put("a", 3);
        cache.put("c", 4);

        assertEquals(Optional.empty(), cache.get("b"));
        assertEquals(Optional.of(3), cache.get("a"));
    }

    @Test
    void removeFreesSpaceAndIsNotAnEviction() {
        LruCache<String, Integer> cache = new LruCache<>(2);
        cache.put("a", 1);
        cache.put("b", 2);

        assertTrue(cache.remove("a"));
        assertFalse(cache.remove("a"));
        cache.put("c", 3);

        assertEquals(List.of("c", "b"), cache.keysMostRecentFirst());
        assertEquals(new CacheStats(0, 0, 0), cache.stats());
    }

    @Test
    void statsCountHitsMissesAndEvictions() {
        LruCache<String, Integer> cache = new LruCache<>(2);
        cache.put("a", 1);
        cache.put("b", 2);
        cache.get("a");
        cache.get("a");
        cache.get("x");
        cache.put("c", 3);
        cache.put("d", 4);

        assertEquals(new CacheStats(2, 1, 2), cache.stats());
    }

    @Test
    void lookingDoesNotCountAsAUse() {
        LruCache<String, Integer> cache = new LruCache<>(2);
        cache.put("a", 1);
        cache.put("b", 2);
        cache.keysMostRecentFirst();
        cache.size();
        cache.stats();
        cache.put("c", 3);

        assertEquals(List.of("c", "b"), cache.keysMostRecentFirst());
        assertEquals(new CacheStats(0, 0, 1), cache.stats());
    }

    @Test
    void neverGrowsPastItsCapacity() {
        LruCache<Integer, Integer> cache = new LruCache<>(10);
        for (int i = 0; i < 1000; i++) cache.put(i, i);

        assertEquals(10, cache.size());
        assertEquals(List.of(999, 998, 997, 996, 995, 994, 993, 992, 991, 990), cache.keysMostRecentFirst());
        assertEquals(990, cache.stats().evictions());
    }

    @Test
    void getAndPutTakeConstantTime() {
        assertTimeoutPreemptively(Duration.ofSeconds(3), () -> {
            LruCache<Integer, Integer> cache = new LruCache<>(100_000);
            for (int i = 0; i < 200_000; i++) cache.put(i, i);
            long sum = 0;
            for (int i = 0; i < 800_000; i++) {
                int k = 100_000 + (i * 7919) % 100_000;
                if (i % 2 == 0) {
                    sum += cache.get(k).orElse(0);
                } else {
                    cache.put(k, i);
                }
            }
            assertEquals(100_000, cache.size());
            assertTrue(sum > 0);
        });
    }
}
