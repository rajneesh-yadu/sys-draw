package shop;

public class Main {
    public static void main(String[] args) {
        Notifications notifications = new Notifications();
        OrderFacade orders = new OrderFacade(new Inventory(), new Payments(), new Shipping(), notifications);
        System.out.println(orders.placeOrder("asha", "sku-lamp", 149900, "Pune"));
        System.out.println(orders.placeOrder("ravi", "sku-lamp", 149900, "Delhi"));
        System.out.println(notifications.sent());
    }
}
