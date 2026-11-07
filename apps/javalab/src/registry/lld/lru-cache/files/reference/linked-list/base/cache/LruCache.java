package cache;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

/**
 * HashMap from key to node (find in O(1)) + doubly linked list in recency order (move and evict
 * in O(1)). One lock (synchronized) guards both, because a get changes the list too.
 */
public class LruCache<K, V> {
    private final int capacity;
    private final Map<K, Node<K, V>> index = new HashMap<>();
    private final RecencyList<K, V> recency = new RecencyList<>();
    private long hits;
    private long misses;
    private long evictions;

    public LruCache(int capacity) {
        if (capacity < 1) throw new IllegalArgumentException("capacity must be at least 1");
        this.capacity = capacity;
    }

    public synchronized Optional<V> get(K key) {
        Node<K, V> node = index.get(key);
        if (node == null) {
            misses++;
            return Optional.empty();
        }
        hits++;
        recency.moveToFront(node);
        return Optional.of(node.value);
    }

    public synchronized void put(K key, V value) {
        Objects.requireNonNull(key, "key");
        Objects.requireNonNull(value, "value");
        Node<K, V> node = index.get(key);
        if (node != null) {
            node.value = value;
            recency.moveToFront(node);
            return;
        }
        if (index.size() == capacity) evictLeastRecent();
        node = new Node<>(key, value);
        index.put(key, node);
        recency.addFirst(node);
    }

    public synchronized boolean remove(K key) {
        Node<K, V> node = index.remove(key);
        if (node == null) return false;
        recency.unlink(node);
        return true;
    }

    public synchronized int size() {
        return index.size();
    }

    public int capacity() {
        return capacity;
    }

    public synchronized List<K> keysMostRecentFirst() {
        return recency.keys();
    }

    public synchronized CacheStats stats() {
        return new CacheStats(hits, misses, evictions);
    }

    private void evictLeastRecent() {
        Node<K, V> last = recency.last();
        recency.unlink(last);
        index.remove(last.key);
        evictions++;
    }
}
