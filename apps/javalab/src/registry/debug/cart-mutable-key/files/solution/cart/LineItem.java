package cart;

/** One line of a cart: a product and how many. Equal by product: the quantity can change. */
public final class LineItem {
    private final String sku;
    private int quantity;

    public LineItem(String sku, int quantity) {
        this.sku = sku;
        this.quantity = quantity;
    }

    public String sku() {
        return sku;
    }

    public int quantity() {
        return quantity;
    }

    void addOne() {
        quantity++;
    }

    @Override
    public boolean equals(Object o) {
        return o instanceof LineItem l && l.sku.equals(sku);
    }

    @Override
    public int hashCode() {
        return sku.hashCode();
    }
}
