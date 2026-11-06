package shop;

public class Order {
    private String status = "NEW";
    private final long total;

    public Order(long total) {
        this.total = total;
    }

    public void pay(long amount) {
        if (!"NEW".equals(status)) throw new IllegalStateException("already paid");
        if (amount < total) throw new IllegalArgumentException("not enough");
        status = "PAID";
    }

    public String getStatus() {
        return status;
    }
}
