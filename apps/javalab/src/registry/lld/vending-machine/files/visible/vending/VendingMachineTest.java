package vending;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Visible tests: run them with Test. More (hidden) tests run when you score your design. */
class VendingMachineTest {

    private static final Product COLA = new Product("A1", "Cola", 25);
    private VendingMachine machine;

    @BeforeEach
    void setUp() {
        machine = new VendingMachine();
        machine.restock(COLA, 2);
    }

    @Test
    void sellsAProductForExactMoney() {
        machine.select("A1");
        assertTrue(machine.insert(Coin.TEN).isEmpty());
        assertTrue(machine.insert(Coin.TEN).isEmpty());

        Optional<Sale> sale = machine.insert(Coin.FIVE);

        assertEquals(COLA, sale.orElseThrow().product());
        assertEquals(List.of(), sale.orElseThrow().change());
        assertEquals(1, machine.stock("A1"));
    }

    @Test
    void givesChangeLargestCoinsFirst() {
        machine.loadCoins(Coin.TWO, 5);
        machine.loadCoins(Coin.ONE, 5);
        machine.select("A1");
        machine.insert(Coin.TEN);
        machine.insert(Coin.TEN);

        Sale sale = machine.insert(Coin.TEN).orElseThrow();

        assertEquals(List.of(Coin.TWO, Coin.TWO, Coin.ONE), sale.change());
        assertEquals(3, machine.coins(Coin.TWO));
        assertEquals(4, machine.coins(Coin.ONE));
    }

    @Test
    void theBalanceGrowsAsCoinsGoIn() {
        machine.select("A1");
        machine.insert(Coin.TEN);
        machine.insert(Coin.TWO);

        assertEquals(12, machine.balance());
    }

    @Test
    void cancelReturnsTheInsertedCoins() {
        machine.select("A1");
        machine.insert(Coin.TEN);
        machine.insert(Coin.FIVE);

        assertEquals(List.of(Coin.TEN, Coin.FIVE), machine.cancel());
        assertEquals(0, machine.balance());
        assertEquals(2, machine.stock("A1"));
    }

    @Test
    void refusesASoldOutProduct() {
        machine.restock(new Product("B2", "Chips", 10), 0);

        assertThrows(SoldOutException.class, () -> machine.select("B2"));
    }
}
