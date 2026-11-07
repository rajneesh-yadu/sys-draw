package payments;

/** Talks to the vendor SDK directly: rupee conversion and status codes leak into checkout. */
public class Checkout {
    private final LegacyPayClient client = new LegacyPayClient();

    public String pay(String orderId, long paise) {
        int status = client.makePayment("ORD-" + orderId, paise / 100.0);
        return status == 200 ? "paid " + orderId : "declined " + orderId;
    }
}
