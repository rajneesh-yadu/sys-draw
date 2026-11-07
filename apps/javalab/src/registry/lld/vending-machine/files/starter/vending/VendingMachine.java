package vending;

import java.util.List;
import java.util.Optional;

/**
 * The vending machine. The tests use only this class's public methods (and Coin, Product, Sale
 * and the two exceptions), so keep these signatures. Everything behind them is your design: add
 * the classes you need (inventory, cash box, the machine's states...).
 *
 * <p>Rules (the clarifying-question defaults):
 *
 * <ul>
 *   <li>The customer selects a product first, then inserts coins. Inserting before selecting:
 *       {@link IllegalStateException}. Selecting again while a product is selected: {@link
 *       IllegalStateException} (cancel first).
 *   <li>Unknown slot code: {@link IllegalArgumentException}. No items left: {@link
 *       SoldOutException}, and nothing is selected.
 *   <li>As soon as the inserted coins cover the price, the product is dispensed and the change is
 *       paid out of the cash box (which also holds the coins just inserted), largest coins first.
 *   <li>If the exact change can't be paid: {@link CannotMakeChangeException} carrying the inserted
 *       coins; stock and cash box are unchanged and the machine is ready for the next customer.
 *   <li>Cancel returns exactly the inserted coins, in the order they went in. Cancel with nothing
 *       selected: {@link IllegalStateException}.
 *   <li>Restocking and loading coins are refused while a product is selected: {@link
 *       IllegalStateException}.
 * </ul>
 */
public class VendingMachine {

    public VendingMachine() {
        throw new UnsupportedOperationException("TODO: an empty machine, ready for customers");
    }

    /** Add {@code quantity} items of the product to its slot (the slot is created if new). */
    public void restock(Product product, int quantity) {
        throw new UnsupportedOperationException("TODO: restock");
    }

    /** Put coins in the cash box so the machine can give change. */
    public void loadCoins(Coin coin, int count) {
        throw new UnsupportedOperationException("TODO: load coins");
    }

    /** Select the product in this slot. */
    public void select(String code) {
        throw new UnsupportedOperationException("TODO: select");
    }

    /** Insert a coin; returns the sale once the price is covered, empty while more is due. */
    public Optional<Sale> insert(Coin coin) {
        throw new UnsupportedOperationException("TODO: insert");
    }

    /** Cancel the current selection and return the inserted coins. */
    public List<Coin> cancel() {
        throw new UnsupportedOperationException("TODO: cancel");
    }

    /** Items left in this slot (0 for an unknown code). */
    public int stock(String code) {
        throw new UnsupportedOperationException("TODO: stock");
    }

    /** Coins of this kind in the cash box. */
    public int coins(Coin coin) {
        throw new UnsupportedOperationException("TODO: coins");
    }

    /** Value of the coins inserted for the current selection (0 when nothing is selected). */
    public int balance() {
        throw new UnsupportedOperationException("TODO: balance");
    }
}
