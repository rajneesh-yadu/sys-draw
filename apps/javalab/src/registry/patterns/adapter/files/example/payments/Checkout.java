package payments;

/** Depends only on PaymentGateway; never sees the vendor SDK. */
public class Checkout {
    private final PaymentGateway gateway;

    public Checkout(PaymentGateway gateway) {
        this.gateway = gateway;
    }

    public String pay(String orderId, long paise) {
        return gateway.charge(orderId, paise);
    }
}
