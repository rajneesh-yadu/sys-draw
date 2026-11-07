package cache;

import java.time.Clock;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.function.BiConsumer;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.locks.Lock;
import java.util.concurrent.locks.ReentrantLock;

/**
 * Composes the JDK's LinkedHashMap in access order (every get and put moves the entry to the
 * end), which is exactly a hash map threaded through a doubly linked list. Because a get changes
 * that order, every operation needs the same exclusive lock: a read-write lock would not help.
 * Values are stamped with their expiry time when the cache has a TTL.
 */
public class LruCache<K, V> {
    private final int capacity;
    private final Duration ttl;
    private final Clock clock;
    private final LinkedHashMap<K, Stamped<V>> entries = new LinkedHashMap<>(16, 0.75f, true);
    private final Lock lock = new ReentrantLock();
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

    public Optional<V> get(K key) {
        lock.lock();
        try {
            Stamped<V> s = entries.get(key);
            if (s != null && s.expiredAt(clock.instant())) {
                entries.remove(key);
                s = null;
            }
            if (s == null) {
                misses++;
                return Optional.empty();
            }
            hits++;
            return Optional.of(s.value());
        } finally {
            lock.unlock();
        }
    }

    public void put(K key, V value) {
        Objects.requireNonNull(key, "key");
        Objects.requireNonNull(value, "value");
        lock.lock();
        try {
            if (!entries.containsKey(key) && entries.size() == capacity) {
                dropExpired();
                if (entries.size() == capacity) {
                    K eldest = entries.keySet().iterator().next();
                    Stamped<V> gone = entries.remove(eldest);
                    evictions++;
                    for (BiConsumer<K, V> l : evictionListeners) l.accept(eldest, gone.value());
                }
            }
            entries.put(key, new Stamped<>(value, ttl == null ? null : clock.instant().plus(ttl)));
        } finally {
            lock.unlock();
        }
    }

    /** Called with the key and value of each entry evicted for lack of room. */
    public void onEviction(BiConsumer<K, V> listener) {
        evictionListeners.add(listener);
    }

    public boolean remove(K key) {
        lock.lock();
        try {
            return entries.remove(key) != null;
        } finally {
            lock.unlock();
        }
    }

    public int size() {
        lock.lock();
        try {
            dropExpired();
            return entries.size();
        } finally {
            lock.unlock();
        }
    }

    public int capacity() {
        return capacity;
    }

    public List<K> keysMostRecentFirst() {
        lock.lock();
        try {
            dropExpired();
            List<K> keys = new ArrayList<>(entries.keySet());
            Collections.reverse(keys);
            return keys;
        } finally {
            lock.unlock();
        }
    }

    public CacheStats stats() {
        lock.lock();
        try {
            return new CacheStats(hits, misses, evictions);
        } finally {
            lock.unlock();
        }
    }

    private void dropExpired() {
        if (ttl == null) return;
        var now = clock.instant();
        entries.values().removeIf(s -> s.expiredAt(now));
    }
}
