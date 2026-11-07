package shop;

import java.util.HashMap;
import java.util.Map;

class Inventory {
    private final Map<String, Integer> stock = new HashMap<>();

    Inventory() {
        stock.put("sku-lamp", 1);
        stock.put("sku-desk", 5);
    }

    boolean reserve(String sku) {
        int left = stock.getOrDefault(sku, 0);
        if (left == 0) return false;
        stock.put(sku, left - 1);
        return true;
    }
}
