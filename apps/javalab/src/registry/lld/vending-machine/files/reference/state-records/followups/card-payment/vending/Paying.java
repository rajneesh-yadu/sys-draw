package vending;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/** A product is selected and {@code paid} coins are in; each coin makes a new Paying. */
record Paying(Product product, List<Coin> paid) implements MachineState {

    Paying {
        paid = List.copyOf(paid);
    }

    @Override
    public Optional<Sale> insert(VendingMachine machine, Coin coin) {
        List<Coin> coins = new ArrayList<>(paid);
        coins.add(coin);
        int total = coins.stream().mapToInt(Coin::value).sum();
        if (total < product.price()) {
            machine.changeState(new Paying(product, coins));
            return Optional.empty();
        }
        machine.changeState(new Ready());
        CashBox box = machine.cashBox();
        box.addAll(coins);
        Optional<List<Coin>> change = box.takeChange(total - product.price());
        if (change.isEmpty()) {
            box.removeAll(coins);
            throw new CannotMakeChangeException(coins);
        }
        machine.inventory().takeOne(product.code());
        return Optional.of(new Sale(product, change.get()));
    }

    @Override
    public Sale payByCard(VendingMachine machine) {
        if (!paid.isEmpty()) throw new IllegalStateException("Coins inserted: cancel first");
        if (!machine.cardReader().charge(product.price())) {
            throw new PaymentDeclinedException();
        }
        machine.changeState(new Ready());
        machine.inventory().takeOne(product.code());
        return new Sale(product, List.of());
    }

    @Override
    public List<Coin> cancel(VendingMachine machine) {
        machine.changeState(new Ready());
        return paid;
    }

    @Override
    public int balance() {
        return paid.stream().mapToInt(Coin::value).sum();
    }
}
