package vending;

import java.util.List;
import java.util.Optional;

/**
 * What the machine does depends on where the customer is: each state answers the customer's
 * actions and moves the machine on. States hold no data of their own (it lives in the machine).
 */
interface MachineState {
    void select(VendingMachine machine, String code);

    Optional<Sale> insert(VendingMachine machine, Coin coin);

    List<Coin> cancel(VendingMachine machine);

    /** Restocking and loading coins are allowed. */
    boolean allowsAdmin();

    default Sale payByCard(VendingMachine machine) {
        throw new IllegalStateException("Select a product first");
    }

    /** The state to switch to for maintenance: only between sales. */
    default MachineState startMaintenance() {
        if (!allowsAdmin()) throw new IllegalStateException("Finish or cancel the sale first");
        return new MaintenanceState();
    }

    default MachineState endMaintenance() {
        throw new IllegalStateException("Not in maintenance");
    }
}
