package vending;

/** The card reader declined the payment; the selection stays. */
public class PaymentDeclinedException extends RuntimeException {
    public PaymentDeclinedException() {
        super("Payment declined");
    }
}
