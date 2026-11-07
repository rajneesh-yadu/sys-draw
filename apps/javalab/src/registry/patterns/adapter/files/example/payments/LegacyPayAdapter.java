package payments;

/** Object adapter: implements our interface, translates each call to the vendor SDK. */
public class LegacyPayAdapter implements PaymentGateway {
    private final LegacyPayClient client;

    public LegacyPayAdapter(LegacyPayClient client) {
        this.client = client;
    }

    @Override
    public String charge(String orderId, long paise) {
        int status = client.makePayment("ORD-" + orderId, paise / 100.0);
        return status == 200 ? "paid " + orderId : "declined " + orderId;
    }
}
