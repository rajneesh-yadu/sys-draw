package quotes;

import java.util.ArrayList;
import java.util.List;

public class Quote {
    private final String currency;
    private final List<String> lines;
    private long totalPaise;
    private String customer = "(none)";

    public Quote(String currency) {
        this.currency = currency;
        this.lines = new ArrayList<>();
    }

    private Quote(Quote other) {
        this.currency = other.currency;
        this.lines = new ArrayList<>(other.lines);
        this.totalPaise = other.totalPaise;
        this.customer = other.customer;
    }

    /** A deep copy: the new quote gets its own list of lines. */
    public Quote copy() {
        return new Quote(this);
    }

    public void billTo(String customer) {
        this.customer = customer;
    }

    public void add(String sku, long paise) {
        lines.add(sku + "=" + paise);
        totalPaise += paise;
    }

    public long total() {
        return totalPaise;
    }

    public String summary() {
        return customer + " " + lines + " total=" + totalPaise + " " + currency;
    }
}
