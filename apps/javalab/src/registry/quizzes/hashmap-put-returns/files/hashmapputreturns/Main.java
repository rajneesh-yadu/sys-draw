package hashmapputreturns;

import java.util.HashMap;
import java.util.Map;

public class Main {
    public static void main(String[] args) {
        Map<String, String> m = new HashMap<>();
        System.out.println(m.put("k", "v1"));
        System.out.println(m.put("k", "v2"));
        System.out.println(m.putIfAbsent("k", "v3"));
        System.out.println(m.get("k"));
    }
}
