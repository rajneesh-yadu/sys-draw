package lru;

import java.util.LinkedHashMap;
import java.util.Set;

/**
 * A least-recently-used cache: a LinkedHashMap in access order keeps the eldest entry at its head,
 * so eviction is "remove the head" (the extends-LinkedHashMap + removeEldestEntry trick works too).
 */
public class LruCache<K, V> {
    private final int capacity;
    private final LinkedHashMap<K, V> entries = new LinkedHashMap<>(16, 0.75f, true);

    public LruCache(int capacity) {
        this.capacity = capacity;
    }

    public V get(K key) {
        return entries.get(key);
    }

    public void put(K key, V value) {
        entries.put(key, value);
        if (entries.size() > capacity) {
            K eldest = entries.keySet().iterator().next();
            entries.remove(eldest);
        }
    }

    public Set<K> keys() {
        return entries.keySet();
    }
}
