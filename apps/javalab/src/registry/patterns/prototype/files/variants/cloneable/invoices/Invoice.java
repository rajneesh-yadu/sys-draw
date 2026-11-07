package invoices;

import java.util.ArrayList;

/**
 * Object.clone(): a field-by-field shallow copy made without calling a constructor. Mutable
 * fields must be copied by hand, final fields can't be reassigned, and clone() throws a checked
 * exception: Effective Java recommends a copy constructor or copy method instead.
 */
public class Invoice implements Cloneable {
    private String customer = "(none)";
    private ArrayList<String> lines = new ArrayList<>();

    @Override
    public Invoice clone() {
        try {
            Invoice copy = (Invoice) super.clone();
            copy.lines = new ArrayList<>(lines);
            return copy;
        } catch (CloneNotSupportedException e) {
            throw new AssertionError(e);
        }
    }

    public void billTo(String customer) {
        this.customer = customer;
    }

    public void add(String line) {
        lines.add(line);
    }
}
