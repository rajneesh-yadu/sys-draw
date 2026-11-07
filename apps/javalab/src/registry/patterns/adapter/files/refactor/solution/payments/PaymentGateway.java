package payments;

/** What our code wants: amounts in paise, a readable result. */
public interface PaymentGateway {
    String charge(String orderId, long paise);
}
