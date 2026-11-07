package cache;

import java.time.Instant;

/** One entry in the recency list. */
final class Node<K, V> {
    final K key;
    V value;
    /** When the entry stops being valid; null when the cache has no TTL. */
    Instant expiresAt;
    Node<K, V> prev;
    Node<K, V> next;

    Node(K key, V value) {
        this.key = key;
        this.value = value;
    }
}
