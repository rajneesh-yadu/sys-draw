package metrics;

public class Checkout {
    public void pay(String orderId) {
        MetricsRegistry.getInstance().increment("payments");
    }
}
