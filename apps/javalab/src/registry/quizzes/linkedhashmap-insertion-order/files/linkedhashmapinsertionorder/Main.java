package linkedhashmapinsertionorder;

import java.util.LinkedHashMap;
import java.util.Map;

public class Main {
    public static void main(String[] args) {
        Map<String, Integer> m = new LinkedHashMap<>();
        m.put("z", 1);
        m.put("a", 2);
        m.put("z", 3);
        m.get("a");
        System.out.println(m);
    }
}
