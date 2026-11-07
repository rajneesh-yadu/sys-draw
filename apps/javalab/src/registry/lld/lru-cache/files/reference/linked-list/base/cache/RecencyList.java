package cache;

import java.util.ArrayList;
import java.util.List;

/**
 * A doubly linked list from most to least recently used, with sentinel nodes at both ends so
 * there are no null checks. Every operation is O(1) except keys().
 */
final class RecencyList<K, V> {
    private final Node<K, V> head = new Node<>(null, null);
    private final Node<K, V> tail = new Node<>(null, null);

    RecencyList() {
        head.next = tail;
        tail.prev = head;
    }

    void addFirst(Node<K, V> node) {
        node.prev = head;
        node.next = head.next;
        head.next.prev = node;
        head.next = node;
    }

    void unlink(Node<K, V> node) {
        node.prev.next = node.next;
        node.next.prev = node.prev;
        node.prev = null;
        node.next = null;
    }

    void moveToFront(Node<K, V> node) {
        unlink(node);
        addFirst(node);
    }

    /** The least recently used node, or null when empty. */
    Node<K, V> last() {
        return tail.prev == head ? null : tail.prev;
    }

    List<K> keys() {
        List<K> keys = new ArrayList<>();
        for (Node<K, V> n = head.next; n != tail; n = n.next) keys.add(n.key);
        return keys;
    }
}
