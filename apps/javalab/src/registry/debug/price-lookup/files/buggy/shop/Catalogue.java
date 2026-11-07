package shop;

import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/** Prices in cents per SKU. */
public final class Catalogue {
    private final Map<Sku, Long> prices = new HashMap<>();
    private final Set<Sku> featured = new HashSet<>();

    public void add(Sku sku, long cents) {
        prices.put(sku, cents);
    }

    public Optional<Long> priceOf(Sku sku) {
        return Optional.ofNullable(prices.get(sku));
    }

    public void feature(Sku sku) {
        featured.add(sku);
    }

    public int featuredCount() {
        return featured.size();
    }
}
