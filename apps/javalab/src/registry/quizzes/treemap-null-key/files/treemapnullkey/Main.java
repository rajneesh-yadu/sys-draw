package treemapnullkey;

import java.util.TreeMap;

public class Main {
    public static void main(String[] args) {
        TreeMap<String, Integer> m = new TreeMap<>();
        m.put("b", 2);
        try {
            m.put(null, 0);
        } catch (NullPointerException e) {
            System.out.println("no null keys");
        }
        System.out.println(m.firstKey());
    }
}
