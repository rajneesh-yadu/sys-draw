package hashmapmutablekey;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class Main {
    public static void main(String[] args) {
        List<String> key = new ArrayList<>(List.of("a"));
        Map<List<String>, String> m = new HashMap<>();
        m.put(key, "found");
        key.add("b");
        System.out.println(m.get(key));
        System.out.println(m.get(List.of("a")));
        System.out.println(m.size());
    }
}
