package cache;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Follow-up: tell interested code when an entry is evicted for lack of room. */
class EvictionListenerFollowUpTest {

    @Test
    void listenersHearAboutCapacityEvictions() {
        LruCache<String, Integer> cache = new LruCache<>(2);
        List<String> heard = new ArrayList<>();
        cache.onEviction((k, v) -> heard.add(k + "=" + v));

        cache.put("a", 1);
        cache.put("b", 2);
        cache.put("c", 3);

        assertEquals(List.of("a=1"), heard);
    }

    @Test
    void removeAndUpdateAreNotEvictions() {
        LruCache<String, Integer> cache = new LruCache<>(2);
        List<String> heard = new ArrayList<>();
        cache.onEviction((k, v) -> heard.add(k));

        cache.put("a", 1);
        cache.put("a", 2);
        cache.remove("a");
        cache.put("b", 1);

        assertEquals(List.of(), heard);
    }

    @Test
    void severalListenersAreCalledInOrder() {
        LruCache<String, Integer> cache = new LruCache<>(1);
        List<String> heard = new ArrayList<>();
        cache.onEviction((k, v) -> heard.add("first " + k));
        cache.onEviction((k, v) -> heard.add("second " + k));

        cache.put("a", 1);
        cache.put("b", 2);

        assertEquals(List.of("first a", "second a"), heard);
    }
}
