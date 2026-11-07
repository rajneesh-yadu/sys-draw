package mapentrysetmodify;

import java.util.HashMap;
import java.util.Map;

public class Main {
    public static void main(String[] args) {
        Map<String, Integer> stock = new HashMap<>(Map.of("pen", 0, "ink", 4, "pad", 0));
        for (String item : stock.keySet()) {
            if (stock.get(item) == 0) {
                stock.remove(item);
            }
        }
        System.out.println(stock);
    }
}
