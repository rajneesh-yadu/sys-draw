package shop;

/** The controller orchestrates four subsystems itself, step by step. */
public class CheckoutController {
    private final Inventory inventory;
    private final Payments payments;
    private final Shipping shipping;
    private final Notifications notifications;

    public CheckoutController(Inventory inventory, Payments payments, Shipping shipping, Notifications notifications) {
        this.inventory = inventory;
        this.payments = payments;
        this.shipping = shipping;
        this.notifications = notifications;
    }

    public String checkout(String customer, String sku, long paise, String address) {
        if (!inventory.reserve(sku)) return "out of stock: " + sku;
        String txn = payments.charge(customer, paise);
        String shipment = shipping.schedule(sku, address);
        notifications.send(customer, "order confirmed " + txn);
        return txn + " / " + shipment;
    }
}
