package hashing;

import java.util.HashMap;
import java.util.Map;

public class Main {
    public static void main(String[] args) {
        Map<String, Integer> stock = new HashMap<>();
        stock.put("apple", 3);
        stock.put("pear", 5);
        stock.put("apple", 4);
        for (int i = 0; i < 12; i++) {
            stock.put("item" + i, i);
        }

        Map<Badge, String> owners = new HashMap<>(64);
        for (int i = 0; i < 9; i++) {
            owners.put(new Badge(i), "dev" + i);
        }
        System.out.println(stock.size() + " " + stock.get("apple"));
        System.out.println(owners.size() + " " + owners.get(new Badge(8)));
    }
}
