package payments;

/** PaymentGateway has one method, so a small adapter can be a lambda. */
public final class Gateways {
    private Gateways() {}

    public static PaymentGateway legacy(LegacyPayClient client) {
        return (orderId, paise) ->
                client.makePayment("ORD-" + orderId, paise / 100.0) == 200 ? "paid " + orderId : "declined " + orderId;
    }
}
