package catalog;

import java.util.ArrayList;
import java.util.List;

/** A composite: holds items (products or other bundles) and prices them as one. */
public class Bundle implements PriceItem {
    private final String name;
    private final int discountPercent;
    private final List<PriceItem> items = new ArrayList<>();

    public Bundle(String name, int discountPercent) {
        this.name = name;
        this.discountPercent = discountPercent;
    }

    public Bundle add(PriceItem item) {
        items.add(item);
        return this;
    }

    public Bundle addProduct(Product product) {
        return add(product);
    }

    public Bundle addBundle(Bundle bundle) {
        return add(bundle);
    }

    @Override
    public String name() {
        return name;
    }

    @Override
    public long price() {
        long sum = 0;
        for (PriceItem item : items) sum += item.price();
        return sum * (100 - discountPercent) / 100;
    }
}
