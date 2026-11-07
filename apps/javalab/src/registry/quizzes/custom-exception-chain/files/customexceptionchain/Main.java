package customexceptionchain;

class PaymentException extends Exception {
    PaymentException(String message, Throwable cause) { super(message, cause); }
}

public class Main {
    static void charge() throws PaymentException {
        try {
            throw new IllegalStateException("card expired");
        } catch (IllegalStateException e) {
            throw new PaymentException("charge failed", e);
        }
    }

    public static void main(String[] args) {
        try {
            charge();
        } catch (PaymentException e) {
            System.out.println(e.getMessage() + " <- " + e.getCause().getMessage());
        }
    }
}
