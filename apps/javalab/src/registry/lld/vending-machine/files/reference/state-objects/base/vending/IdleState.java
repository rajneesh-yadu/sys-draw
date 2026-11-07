package vending;

import java.util.List;
import java.util.Optional;

/** Waiting for a customer to select a product. */
class IdleState implements MachineState {

    @Override
    public void select(VendingMachine machine, String code) {
        Product product = machine.inventory().available(code);
        machine.startSale(product);
        machine.setState(new HasSelectionState());
    }

    @Override
    public Optional<Sale> insert(VendingMachine machine, Coin coin) {
        throw new IllegalStateException("Select a product first");
    }

    @Override
    public List<Coin> cancel(VendingMachine machine) {
        throw new IllegalStateException("Nothing selected");
    }

    @Override
    public boolean allowsAdmin() {
        return true;
    }
}
