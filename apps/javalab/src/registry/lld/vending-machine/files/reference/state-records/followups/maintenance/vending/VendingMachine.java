package vending;

import java.util.List;
import java.util.Optional;

/** The machine (State pattern context): it only knows its stock, its coins and its state. */
public class VendingMachine {
    private final Inventory inventory = new Inventory();
    private final CashBox cashBox = new CashBox();
    private MachineState state = new Ready();

    public VendingMachine() {}

    public void restock(Product product, int quantity) {
        requireAdmin();
        inventory.add(product, quantity);
    }

    public void loadCoins(Coin coin, int count) {
        requireAdmin();
        cashBox.add(coin, count);
    }

    public void select(String code) {
        state.select(this, code);
    }

    public Optional<Sale> insert(Coin coin) {
        return state.insert(this, coin);
    }

    public List<Coin> cancel() {
        return state.cancel(this);
    }

    public void startMaintenance() {
        state = state.startMaintenance();
    }

    public void endMaintenance() {
        state = state.endMaintenance();
    }

    public int stock(String code) {
        return inventory.count(code);
    }

    public int coins(Coin coin) {
        return cashBox.count(coin);
    }

    public int balance() {
        return state.balance();
    }

    void changeState(MachineState next) {
        state = next;
    }

    Inventory inventory() {
        return inventory;
    }

    CashBox cashBox() {
        return cashBox;
    }

    private void requireAdmin() {
        if (!state.allowsAdmin()) {
            throw new IllegalStateException("Finish or cancel the sale first");
        }
    }
}
