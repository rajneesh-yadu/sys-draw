package invoices;

import java.util.List;

/**
 * Immutable prototype: a record whose with-methods return a modified copy. No copy can corrupt
 * the template because nothing is ever mutated.
 */
public record Invoice(String customer, String currency, List<String> lines) {
    public Invoice {
        lines = List.copyOf(lines);
    }

    public Invoice withCustomer(String customer) {
        return new Invoice(customer, currency, lines);
    }

    public Invoice withLine(String line) {
        List<String> more = new java.util.ArrayList<>(lines);
        more.add(line);
        return new Invoice(customer, currency, more);
    }
}
