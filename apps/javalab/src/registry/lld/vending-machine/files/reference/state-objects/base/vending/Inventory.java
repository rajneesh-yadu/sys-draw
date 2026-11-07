package vending;

import java.util.HashMap;
import java.util.Map;

/** Products by slot code and how many items each slot holds. */
class Inventory {
    private final Map<String, Product> products = new HashMap<>();
    private final Map<String, Integer> counts = new HashMap<>();

    void add(Product product, int quantity) {
        if (quantity < 0) throw new IllegalArgumentException("quantity < 0");
        products.put(product.code(), product);
        counts.merge(product.code(), quantity, Integer::sum);
    }

    /** The product in the slot; unknown code: IllegalArgumentException, empty: SoldOutException. */
    Product available(String code) {
        Product p = products.get(code);
        if (p == null) throw new IllegalArgumentException("No slot " + code);
        if (count(code) == 0) throw new SoldOutException(code);
        return p;
    }

    void takeOne(String code) {
        counts.merge(code, -1, Integer::sum);
    }

    int count(String code) {
        return counts.getOrDefault(code, 0);
    }
}
