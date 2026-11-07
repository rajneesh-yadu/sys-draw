package vending;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/**
 * The machine (State pattern context): customer actions go to the current {@link MachineState};
 * the sale in progress (selected product and inserted coins) lives here, so the states can be
 * shared and stateless.
 */
public class VendingMachine {
    private final Inventory inventory = new Inventory();
    private final CashBox cashBox = new CashBox();
    private final List<Coin> inserted = new ArrayList<>();
    private MachineState state = new IdleState();
    private Product selected;
    private CardReader cardReader;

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

    public void connectCardReader(CardReader reader) {
        cardReader = reader;
    }

    public Sale payByCard() {
        return state.payByCard(this);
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
        return inserted.stream().mapToInt(Coin::value).sum();
    }

    // ---- used by the states ----

    void setState(MachineState next) {
        state = next;
    }

    Inventory inventory() {
        return inventory;
    }

    CashBox cashBox() {
        return cashBox;
    }

    CardReader cardReader() {
        if (cardReader == null) throw new IllegalStateException("No card reader connected");
        return cardReader;
    }

    Product selected() {
        return selected;
    }

    void startSale(Product product) {
        selected = product;
        inserted.clear();
    }

    void addCoin(Coin coin) {
        inserted.add(coin);
    }

    /** Clear the sale in progress and hand back its coins. */
    List<Coin> endSale() {
        List<Coin> coins = List.copyOf(inserted);
        inserted.clear();
        selected = null;
        return coins;
    }

    private void requireAdmin() {
        if (!state.allowsAdmin()) {
            throw new IllegalStateException("Finish or cancel the sale first");
        }
    }
}
