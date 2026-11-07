package vending;

import java.util.List;

/** The machine can't give the exact change: the sale is cancelled and the coins come back. */
public class CannotMakeChangeException extends RuntimeException {
    private final List<Coin> refund;

    public CannotMakeChangeException(List<Coin> refund) {
        super("Cannot make change, returning " + refund);
        this.refund = List.copyOf(refund);
    }

    /** The coins the customer inserted, in the order they went in. */
    public List<Coin> refund() {
        return refund;
    }
}
