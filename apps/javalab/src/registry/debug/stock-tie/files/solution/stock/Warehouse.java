package stock;

import java.util.HashMap;
import java.util.Map;
import java.util.Objects;

/** Units in stock per product. */
public final class Warehouse {
    private final Map<String, Integer> units = new HashMap<>();

    public void receive(String product, int count) {
        units.merge(product, count, Integer::sum);
    }

    /** True when both products have the same number of units. */
    public boolean sameStock(String a, String b) {
        return Objects.equals(units.get(a), units.get(b));
    }
}
