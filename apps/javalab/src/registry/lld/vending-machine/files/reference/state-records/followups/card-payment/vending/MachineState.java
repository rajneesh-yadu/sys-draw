package vending;

import java.util.List;
import java.util.Optional;

/**
 * One immutable value per situation; a state that changes creates the next one and hands it to
 * the machine. The sale in progress (product, coins) lives in the state, not in the machine.
 */
interface MachineState {

    default void select(VendingMachine machine, String code) {
        throw new IllegalStateException("A product is already selected: cancel first");
    }

    default Optional<Sale> insert(VendingMachine machine, Coin coin) {
        throw new IllegalStateException("Select a product first");
    }

    default List<Coin> cancel(VendingMachine machine) {
        throw new IllegalStateException("Nothing selected");
    }

    default Sale payByCard(VendingMachine machine) {
        throw new IllegalStateException("Select a product first");
    }

    /** Value of the coins inserted so far. */
    default int balance() {
        return 0;
    }

    /** Restocking and loading coins are allowed. */
    default boolean allowsAdmin() {
        return false;
    }

    /** The state to switch to for maintenance: only between sales. */
    default MachineState startMaintenance() {
        if (!allowsAdmin()) throw new IllegalStateException("Finish or cancel the sale first");
        return new Maintenance();
    }

    default MachineState endMaintenance() {
        throw new IllegalStateException("Not in maintenance");
    }
}
