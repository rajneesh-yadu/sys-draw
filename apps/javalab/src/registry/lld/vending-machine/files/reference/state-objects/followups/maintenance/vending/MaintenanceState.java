package vending;

import java.util.List;
import java.util.Optional;

/** Closed to customers; the operator restocks and loads coins. */
class MaintenanceState implements MachineState {

    @Override
    public void select(VendingMachine machine, String code) {
        throw closed();
    }

    @Override
    public Optional<Sale> insert(VendingMachine machine, Coin coin) {
        throw closed();
    }

    @Override
    public List<Coin> cancel(VendingMachine machine) {
        throw closed();
    }

    @Override
    public boolean allowsAdmin() {
        return true;
    }

    @Override
    public MachineState startMaintenance() {
        throw new IllegalStateException("Already in maintenance");
    }

    @Override
    public MachineState endMaintenance() {
        return new IdleState();
    }

    private static IllegalStateException closed() {
        return new IllegalStateException("Out of service: maintenance");
    }
}
