package cache;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.concurrent.locks.Lock;
import java.util.concurrent.locks.ReentrantLock;

/**
 * Composes the JDK's LinkedHashMap in access order (every get and put moves the entry to the
 * end), which is exactly a hash map threaded through a doubly linked list. Because a get changes
 * that order, every operation needs the same exclusive lock: a read-write lock would not help.
 */
public class LruCache<K, V> {
    private final int capacity;
    private final LinkedHashMap<K, V> entries = new LinkedHashMap<>(16, 0.75f, true);
    private final Lock lock = new ReentrantLock();
    private long hits;
    private long misses;
    private long evictions;

    public LruCache(int capacity) {
        if (capacity < 1) throw new IllegalArgumentException("capacity must be at least 1");
        this.capacity = capacity;
    }

    public Optional<V> get(K key) {
        lock.lock();
        try {
            V value = entries.get(key);
            if (value == null) {
                misses++;
                return Optional.empty();
            }
            hits++;
            return Optional.of(value);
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
                K eldest = entries.keySet().iterator().next();
                entries.remove(eldest);
                evictions++;
            }
            entries.put(key, value);
        } finally {
            lock.unlock();
        }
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
}
