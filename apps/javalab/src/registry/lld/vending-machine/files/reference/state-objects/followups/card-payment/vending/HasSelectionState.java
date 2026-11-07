package vending;

import java.util.List;
import java.util.Optional;

/** A product is selected; coins go in until the price is covered. */
class HasSelectionState implements MachineState {

    @Override
    public void select(VendingMachine machine, String code) {
        throw new IllegalStateException("A product is already selected: cancel first");
    }

    @Override
    public Optional<Sale> insert(VendingMachine machine, Coin coin) {
        machine.addCoin(coin);
        Product product = machine.selected();
        int paid = machine.balance();
        if (paid < product.price()) return Optional.empty();

        List<Coin> coins = machine.endSale();
        machine.setState(new IdleState());
        CashBox box = machine.cashBox();
        box.addAll(coins);
        Optional<List<Coin>> change = box.takeChange(paid - product.price());
        if (change.isEmpty()) {
            box.removeAll(coins);
            throw new CannotMakeChangeException(coins);
        }
        machine.inventory().takeOne(product.code());
        return Optional.of(new Sale(product, change.get()));
    }

    @Override
    public Sale payByCard(VendingMachine machine) {
        if (machine.balance() > 0) throw new IllegalStateException("Coins inserted: cancel first");
        Product product = machine.selected();
        if (!machine.cardReader().charge(product.price())) {
            throw new PaymentDeclinedException();
        }
        machine.endSale();
        machine.setState(new IdleState());
        machine.inventory().takeOne(product.code());
        return new Sale(product, List.of());
    }

    @Override
    public List<Coin> cancel(VendingMachine machine) {
        List<Coin> coins = machine.endSale();
        machine.setState(new IdleState());
        return coins;
    }

    @Override
    public boolean allowsAdmin() {
        return false;
    }
}
