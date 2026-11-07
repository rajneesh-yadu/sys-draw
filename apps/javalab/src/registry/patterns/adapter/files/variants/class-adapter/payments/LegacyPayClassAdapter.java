package payments;

/**
 * Class adapter: inherits the adaptee instead of wrapping it. No extra object, but it is tied to
 * one concrete class, exposes the adaptee's public methods too, and Java allows only one
 * superclass.
 */
public class LegacyPayClassAdapter extends LegacyPayClient implements PaymentGateway {
    @Override
    public String charge(String orderId, long paise) {
        return makePayment("ORD-" + orderId, paise / 100.0) == 200 ? "paid " + orderId : "declined " + orderId;
    }
}
