package vending;

import java.util.List;

/** No sale in progress. */
record Ready() implements MachineState {

    @Override
    public void select(VendingMachine machine, String code) {
        Product product = machine.inventory().available(code);
        machine.changeState(new Paying(product, List.of()));
    }

    @Override
    public boolean allowsAdmin() {
        return true;
    }
}
