package quotes;

import java.util.ArrayList;
import java.util.List;

public class Quote {
    private final String currency;
    private final List<String> lines = new ArrayList<>();
    private long totalPaise;
    private String customer = "(none)";

    public Quote(String currency) {
        this.currency = currency;
    }

    public String currency() {
        return currency;
    }

    public List<String> lines() {
        return lines;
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
