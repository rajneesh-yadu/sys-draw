package unboxingnullnpe;

import java.util.HashMap;
import java.util.Map;

public class Main {
    public static void main(String[] args) {
        Map<String, Integer> stock = new HashMap<>();
        stock.put("pen", 3);
        try {
            int pencils = stock.get("pencil");
            System.out.println("pencils " + pencils);
        } catch (NullPointerException e) {
            System.out.println("NPE");
        }
        System.out.println("pens " + stock.getOrDefault("pen", 0));
    }
}
