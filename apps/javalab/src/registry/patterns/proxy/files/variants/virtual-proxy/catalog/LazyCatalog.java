package catalog;

import java.util.function.Supplier;

/**
 * Virtual proxy: delays creating an expensive object (opening a connection) until the first
 * call. Hibernate's lazy-loaded entities work this way.
 */
public class LazyCatalog implements ProductCatalog {
    private final Supplier<ProductCatalog> factory;
    private ProductCatalog real;

    public LazyCatalog(Supplier<ProductCatalog> factory) {
        this.factory = factory;
    }

    @Override
    public String find(String sku) {
        if (real == null) real = factory.get();
        return real.find(sku);
    }
}
