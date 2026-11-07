package cache;

import java.util.List;
import java.util.Optional;

/**
 * A fixed-size cache that evicts the least recently used entry. The tests use only these public
 * methods (and CacheStats), so keep the signatures; everything behind them is your design.
 *
 * <p>Rules (the clarifying-question defaults):
 *
 * <ul>
 *   <li>Capacity below 1: {@link IllegalArgumentException}. Null keys or values: {@link
 *       NullPointerException}.
 *   <li>get and put both count as a use: the entry becomes the most recently used. A hit counts
 *       in {@code hits}, a miss in {@code misses}.
 *   <li>Putting a new key into a full cache first evicts the least recently used entry (counted
 *       in {@code evictions}). Putting an existing key replaces its value and evicts nothing.
 *   <li>remove is not an eviction and not a hit or miss. size, capacity, stats and
 *       keysMostRecentFirst don't count as a use.
 *   <li>get and put take constant time: a million operations on a cache of 100,000 entries
 *       finish well within a second or two.
 *   <li>Many threads use the cache at once: it never loses track of an entry or grows past its
 *       capacity.
 * </ul>
 */
public class LruCache<K, V> {

    public LruCache(int capacity) {
        throw new UnsupportedOperationException("TODO: an empty cache");
    }

    /** The value, if present (and the entry becomes the most recently used). */
    public Optional<V> get(K key) {
        throw new UnsupportedOperationException("TODO: get");
    }

    /** Add or replace; may evict the least recently used entry. */
    public void put(K key, V value) {
        throw new UnsupportedOperationException("TODO: put");
    }

    /** Remove the entry; true if it was there. */
    public boolean remove(K key) {
        throw new UnsupportedOperationException("TODO: remove");
    }

    public int size() {
        throw new UnsupportedOperationException("TODO: size");
    }

    public int capacity() {
        throw new UnsupportedOperationException("TODO: capacity");
    }

    /** The keys from most to least recently used. */
    public List<K> keysMostRecentFirst() {
        throw new UnsupportedOperationException("TODO: keys in order");
    }

    public CacheStats stats() {
        throw new UnsupportedOperationException("TODO: stats");
    }
}
