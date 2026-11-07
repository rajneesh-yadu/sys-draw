package cache;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.BiConsumer;

/**
 * HashMap from key to node (find in O(1)) + doubly linked list in recency order (move and evict
 * in O(1)). One lock (synchronized) guards both, because a get changes the list too. With a TTL,
 * an entry expires {@code ttl} after its last put; expired entries are dropped when touched, and
 * all at once before a new key would evict a live one.
 */
public class LruCache<K, V> {
    private final int capacity;
    private final Map<K, Node<K, V>> index = new HashMap<>();
    private final RecencyList<K, V> recency = new RecencyList<>();
    private final Duration ttl;
    private final Clock clock;
    private final List<BiConsumer<K, V>> evictionListeners = new CopyOnWriteArrayList<>();
    private long hits;
    private long misses;
    private long evictions;

    public LruCache(int capacity) {
        this(capacity, null, Clock.systemUTC());
    }

    public LruCache(int capacity, Duration ttl, Clock clock) {
        if (capacity < 1) throw new IllegalArgumentException("capacity must be at least 1");
        this.capacity = capacity;
        this.ttl = ttl;
        this.clock = clock;
    }

    public synchronized Optional<V> get(K key) {
        Node<K, V> node = index.get(key);
        if (node != null && expired(node)) {
            drop(node);
            node = null;
        }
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
            node.expiresAt = expiry();
            recency.moveToFront(node);
            return;
        }
        if (index.size() == capacity) dropExpired();
        if (index.size() == capacity) evictLeastRecent();
        node = new Node<>(key, value);
        node.expiresAt = expiry();
        index.put(key, node);
        recency.addFirst(node);
    }

    /** Called with the key and value of each entry evicted for lack of room. */
    public void onEviction(BiConsumer<K, V> listener) {
        evictionListeners.add(listener);
    }

    public synchronized boolean remove(K key) {
        Node<K, V> node = index.remove(key);
        if (node == null) return false;
        recency.unlink(node);
        return true;
    }

    public synchronized int size() {
        dropExpired();
        return index.size();
    }

    public int capacity() {
        return capacity;
    }

    public synchronized List<K> keysMostRecentFirst() {
        dropExpired();
        return recency.keys();
    }

    public synchronized CacheStats stats() {
        return new CacheStats(hits, misses, evictions);
    }

    private Instant expiry() {
        return ttl == null ? null : clock.instant().plus(ttl);
    }

    private boolean expired(Node<K, V> node) {
        return node.expiresAt != null && !clock.instant().isBefore(node.expiresAt);
    }

    private void drop(Node<K, V> node) {
        recency.unlink(node);
        index.remove(node.key);
    }

    private void dropExpired() {
        if (ttl == null) return;
        index.values().removeIf(n -> {
            if (!expired(n)) return false;
            recency.unlink(n);
            return true;
        });
    }

    private void evictLeastRecent() {
        Node<K, V> last = recency.last();
        recency.unlink(last);
        index.remove(last.key);
        evictions++;
        for (BiConsumer<K, V> l : evictionListeners) l.accept(last.key, last.value);
    }
}
