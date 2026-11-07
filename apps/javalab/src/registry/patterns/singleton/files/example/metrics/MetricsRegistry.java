package metrics;

import java.util.HashMap;
import java.util.Map;

/** One registry per JVM, so every part of the app counts into the same place. */
public final class MetricsRegistry {
    private static final MetricsRegistry INSTANCE = new MetricsRegistry();

    private final Map<String, Integer> counters = new HashMap<>();

    private MetricsRegistry() {}

    public static MetricsRegistry getInstance() {
        return INSTANCE;
    }

    public void increment(String name) {
        counters.put(name, count(name) + 1);
    }

    public int count(String name) {
        return counters.getOrDefault(name, 0);
    }
}
