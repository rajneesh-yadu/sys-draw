package flags;

import java.util.HashMap;
import java.util.Map;

/** Feature flags shared by the whole app. */
public class FeatureFlags {
    private static FeatureFlags instance;

    private final Map<String, Boolean> flags = new HashMap<>();

    private FeatureFlags() {
        flags.put("new-checkout", false);
    }

    public static FeatureFlags getInstance() {
        if (instance == null) {
            instance = new FeatureFlags();
        }
        return instance;
    }

    public boolean isOn(String flag) {
        return flags.getOrDefault(flag, false);
    }

    public void set(String flag, boolean on) {
        flags.put(flag, on);
    }
}
