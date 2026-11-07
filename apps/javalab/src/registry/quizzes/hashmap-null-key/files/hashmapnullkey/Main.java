package hashmapnullkey;

import java.util.HashMap;
import java.util.Map;

public class Main {
    public static void main(String[] args) {
        Map<String, Integer> m = new HashMap<>();
        m.put(null, 1);
        m.put(null, 2);
        m.put("a", null);
        System.out.println(m.size() + " " + m.get(null) + " " + m.containsKey("a") + " " + m.get("b"));
    }
}
