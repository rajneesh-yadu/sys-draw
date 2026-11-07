package invoices;

import java.util.ArrayList;
import java.util.List;

public class Invoice implements Copyable<Invoice> {
    private final String currency;
    private final List<LineItem> lines;
    private String customer = "(none)";

    public Invoice(String currency) {
        this.currency = currency;
        this.lines = new ArrayList<>();
    }

    /** Deep enough: a new list, sharing the immutable LineItems. */
    private Invoice(Invoice other) {
        this.currency = other.currency;
        this.customer = other.customer;
        this.lines = new ArrayList<>(other.lines);
    }

    @Override
    public Invoice copy() {
        return new Invoice(this);
    }

    public void billTo(String customer) {
        this.customer = customer;
    }

    public void add(LineItem line) {
        lines.add(line);
    }

    public String summary() {
        long total = 0;
        for (LineItem line : lines) total += line.paise();
        return customer + ": " + lines.size() + " lines, " + total + " " + currency;
    }
}
