package logging;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Levels set by name; a name without one inherits from its nearest dotted parent, then root. */
class Levels {
    private final Map<String, Level> byName = new ConcurrentHashMap<>();

    Levels() {
        byName.put("", Level.INFO);
    }

    void set(String name, Level level) {
        byName.put(name, level);
    }

    Level effective(String name) {
        String n = name;
        while (true) {
            Level own = byName.get(n);
            if (own != null) return own;
            int dot = n.lastIndexOf('.');
            n = dot < 0 ? "" : n.substring(0, dot);
        }
    }
}
