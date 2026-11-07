package shop;

/** One call for the whole checkout; the subsystems stay simple and unaware of each other. */
public class OrderFacade {
    private final Inventory inventory;
    private final Payments payments;
    private final Shipping shipping;
    private final Notifications notifications;

    public OrderFacade(Inventory inventory, Payments payments, Shipping shipping, Notifications notifications) {
        this.inventory = inventory;
        this.payments = payments;
        this.shipping = shipping;
        this.notifications = notifications;
    }

    public String placeOrder(String customer, String sku, long paise, String address) {
        if (!inventory.reserve(sku)) return "out of stock: " + sku;
        String txn = payments.charge(customer, paise);
        String shipment = shipping.schedule(sku, address);
        notifications.send(customer, "order confirmed " + txn);
        return txn + " / " + shipment;
    }
}
