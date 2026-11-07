package vending;

/** The selected product has no items left. */
public class SoldOutException extends RuntimeException {
    public SoldOutException(String code) {
        super("Sold out: " + code);
    }
}
