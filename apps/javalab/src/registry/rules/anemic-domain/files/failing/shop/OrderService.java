package shop;

public class OrderService {
    public void pay(Order order, long amount) {
        if (!"NEW".equals(order.getStatus())) {
            throw new IllegalStateException("already paid");
        }
        if (amount < order.getTotal()) {
            throw new IllegalArgumentException("not enough");
        }
        order.setStatus("PAID");
    }
}
