package shop;

/**
 * The facade is the only public type in the package: the subsystems are package-private, so
 * other packages cannot reach around it. (Java modules can enforce the same at a larger scale by
 * exporting only the facade's package.)
 */
public final class OrderFacade {
    private final Inventory inventory = new Inventory();
    private final Payments payments = new Payments();
    private final Shipping shipping = new Shipping();
    private final Notifications notifications = new Notifications();

    public String placeOrder(String customer, String sku, long paise, String address) {
        if (!inventory.reserve(sku)) return "out of stock: " + sku;
        String txn = payments.charge(customer, paise);
        String shipment = shipping.schedule(sku, address);
        notifications.send(customer, "order confirmed " + txn);
        return txn + " / " + shipment;
    }
}
