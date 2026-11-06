package demo;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class Inventory {
    private final Map<String, Integer> stock = new HashMap<>();
    private final List<String> log = new ArrayList<>();

    void add(String item, int qty) {
        stock.merge(item, qty, Integer::sum);
        log.add("+" + qty + " " + item);
    }

    int total() {
        int sum = 0;
        for (int q : stock.values()) {
            sum += q;
        }
        return sum;
    }

    public static void main(String[] args) {
        Inventory inv = new Inventory();
        inv.add("apple", 3);
        inv.add("pear", 2);
        inv.add("apple", 1);
        List<String> big = new ArrayList<>();
        inv.stock.forEach((k, v) -> {
            if (v > 2) {
                big.add(k);
            }
        });
        System.out.println(inv.total() + " " + big + " " + inv.log.size());
    }
}
