package catalog;

/** The component: a product and a bundle of products answer the same questions. */
public interface PriceItem {
    String name();

    long price();
}
