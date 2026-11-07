package catalog;

import java.util.ArrayList;
import java.util.List;

/** Two lists and two loops: one for products, one for nested bundles. */
public class Bundle {
    private final String name;
    private final int discountPercent;
    private final List<Product> products = new ArrayList<>();
    private final List<Bundle> bundles = new ArrayList<>();

    public Bundle(String name, int discountPercent) {
        this.name = name;
        this.discountPercent = discountPercent;
    }

    public Bundle addProduct(Product product) {
        products.add(product);
        return this;
    }

    public Bundle addBundle(Bundle bundle) {
        bundles.add(bundle);
        return this;
    }

    public String name() {
        return name;
    }

    public long price() {
        long sum = 0;
        for (Product p : products) sum += p.price();
        for (Bundle b : bundles) sum += b.price();
        return sum * (100 - discountPercent) / 100;
    }
}
