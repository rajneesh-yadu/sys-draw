package lru;

import java.util.LinkedHashMap;
import java.util.Map;

public class Main {
    public static void main(String[] args) {
        LruCache<String, String> cache = new LruCache<>(3);
        cache.put("a", "alpha");
        cache.put("b", "beta");
        cache.put("c", "gamma");
        cache.get("a");
        cache.put("d", "delta");
        System.out.println(cache.keys());

        Map<String, Integer> insertion = new LinkedHashMap<>();
        insertion.put("z", 1);
        insertion.put("y", 2);
        insertion.put("x", 3);
        insertion.get("z");
        System.out.println(insertion.keySet());
    }
}
