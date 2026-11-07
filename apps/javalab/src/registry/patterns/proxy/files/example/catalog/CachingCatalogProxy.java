package catalog;

import java.util.HashMap;
import java.util.Map;

/** A caching proxy: same interface, answers repeat lookups without calling the remote. */
public class CachingCatalogProxy implements ProductCatalog {
    private final ProductCatalog remote;
    private final Map<String, String> cache = new HashMap<>();

    public CachingCatalogProxy(ProductCatalog remote) {
        this.remote = remote;
    }

    @Override
    public String find(String sku) {
        String hit = cache.get(sku);
        if (hit != null) return hit;
        String product = remote.find(sku);
        cache.put(sku, product);
        return product;
    }
}
