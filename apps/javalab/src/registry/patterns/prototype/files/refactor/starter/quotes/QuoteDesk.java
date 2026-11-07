package quotes;

/** Every new quote starts from the standard one; the desk copies it field by field. */
public class QuoteDesk {
    private final Quote standard = new Quote("INR");

    public QuoteDesk() {
        standard.add("setup-fee", 50000);
        standard.add("support-1y", 20000);
    }

    public Quote newQuote(String customer) {
        Quote q = new Quote(standard.currency());
        for (String line : standard.lines()) {
            String[] parts = line.split("=");
            q.add(parts[0], Long.parseLong(parts[1]));
        }
        q.billTo(customer);
        return q;
    }

    public Quote standard() {
        return standard;
    }
}
