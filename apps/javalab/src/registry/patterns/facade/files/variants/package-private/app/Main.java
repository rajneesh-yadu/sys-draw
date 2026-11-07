package app;

import shop.OrderFacade;

public class Main {
    public static void main(String[] args) {
        OrderFacade orders = new OrderFacade();
        System.out.println(orders.placeOrder("asha", "sku-desk", 899900, "Pune"));
    }
}
