package shop;

/** Handles the request; the order workflow lives behind the facade. */
public class CheckoutController {
    private final OrderFacade orders;

    public CheckoutController(OrderFacade orders) {
        this.orders = orders;
    }

    public String checkout(String customer, String sku, long paise, String address) {
        return orders.placeOrder(customer, sku, paise, address);
    }
}
