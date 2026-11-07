package metrics;

import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

/**
 * Double-checked locking: lock only while the instance is still null. The field must be volatile,
 * or another thread can see the reference before the constructor has finished.
 */
public final class MetricsRegistry {
    private static volatile MetricsRegistry instance;

    private final ConcurrentMap<String, Integer> counters = new ConcurrentHashMap<>();

    private MetricsRegistry() {}

    public static MetricsRegistry getInstance() {
        MetricsRegistry local = instance;
        if (local == null) {
            synchronized (MetricsRegistry.class) {
                local = instance;
                if (local == null) {
                    local = new MetricsRegistry();
                    instance = local;
                }
            }
        }
        return local;
    }

    public void increment(String name) {
        counters.merge(name, 1, Integer::sum);
    }

    public int count(String name) {
        return counters.getOrDefault(name, 0);
    }
}
