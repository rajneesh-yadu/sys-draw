package flags;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Feature flags shared by the whole app. */
public final class FeatureFlags {
    private final Map<String, Boolean> flags = new ConcurrentHashMap<>();

    private FeatureFlags() {
        flags.put("new-checkout", false);
    }

    private static final class Holder {
        static final FeatureFlags INSTANCE = new FeatureFlags();
    }

    public static FeatureFlags getInstance() {
        return Holder.INSTANCE;
    }

    public boolean isOn(String flag) {
        return flags.getOrDefault(flag, false);
    }

    public void set(String flag, boolean on) {
        flags.put(flag, on);
    }
}
