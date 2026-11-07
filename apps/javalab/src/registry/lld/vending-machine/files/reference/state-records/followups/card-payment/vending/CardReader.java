package vending;

/** A card terminal: charges the amount and says whether the payment went through. */
public interface CardReader {
    boolean charge(int amount);
}
