package metrics;

import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

/**
 * Enum singleton (Effective Java item 3): the JVM guarantees one INSTANCE, and serialization and
 * reflection cannot make a second one. It cannot extend another class.
 */
public enum MetricsRegistry {
    INSTANCE;

    private final ConcurrentMap<String, Integer> counters = new ConcurrentHashMap<>();

    public void increment(String name) {
        counters.merge(name, 1, Integer::sum);
    }

    public int count(String name) {
        return counters.getOrDefault(name, 0);
    }
}
