package payments;

/** A vendor SDK we cannot change: rupees as a double, answers with a status code. */
public class LegacyPayClient {
    public int makePayment(String reference, double rupees) {
        return rupees > 0 ? 200 : 402;
    }
}
