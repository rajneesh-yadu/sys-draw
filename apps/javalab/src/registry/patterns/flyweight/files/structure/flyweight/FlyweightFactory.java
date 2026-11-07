package flyweight;

import java.util.HashMap;
import java.util.Map;

public class FlyweightFactory {
    private final Map<String, Flyweight> pool = new HashMap<>();

    public Flyweight get(String key) {
        Flyweight f = pool.get(key);
        if (f == null) {
            f = new Flyweight(key);
            pool.put(key, f);
        }
        return f;
    }
}
