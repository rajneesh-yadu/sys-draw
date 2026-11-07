package payments;

public class Checkout {
    private final PaymentGateway gateway;

    public Checkout(PaymentGateway gateway) {
        this.gateway = gateway;
    }

    public Checkout() {
        this(new LegacyPayAdapter(new LegacyPayClient()));
    }

    public String pay(String orderId, long paise) {
        return gateway.charge(orderId, paise);
    }
}
