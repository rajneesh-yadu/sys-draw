package metrics;

import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

/**
 * Initialization-on-demand holder (Bill Pugh): Holder is initialised the first time getInstance()
 * reads it, and the JVM runs class initialisation exactly once, under a lock. Lazy and thread-safe
 * with no synchronized on the hot path.
 */
public final class MetricsRegistry {
    private final ConcurrentMap<String, Integer> counters = new ConcurrentHashMap<>();

    private MetricsRegistry() {}

    private static final class Holder {
        static final MetricsRegistry INSTANCE = new MetricsRegistry();
    }

    public static MetricsRegistry getInstance() {
        return Holder.INSTANCE;
    }

    public void increment(String name) {
        counters.merge(name, 1, Integer::sum);
    }

    public int count(String name) {
        return counters.getOrDefault(name, 0);
    }
}
