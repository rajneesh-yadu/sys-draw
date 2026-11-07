package shop;

/** Wires the app together. */
public final class Shop {
    private Shop() {}

    public static CheckoutController controller(Notifications notifications) {
        return new CheckoutController(new Inventory(), new Payments(), new Shipping(), notifications);
    }
}
