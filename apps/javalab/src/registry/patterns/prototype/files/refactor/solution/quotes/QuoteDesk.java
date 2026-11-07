package quotes;

/** Every new quote starts as a copy of the standard one. */
public class QuoteDesk {
    private final Quote standard = new Quote("INR");

    public QuoteDesk() {
        standard.add("setup-fee", 50000);
        standard.add("support-1y", 20000);
    }

    public Quote newQuote(String customer) {
        Quote q = standard.copy();
        q.billTo(customer);
        return q;
    }

    public Quote standard() {
        return standard;
    }
}
