package vending;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class VendingMachineHiddenTest {

    private static final Product COLA = new Product("A1", "Cola", 25);
    private static final Product GUM = new Product("C3", "Gum", 3);
    private VendingMachine machine;

    @BeforeEach
    void setUp() {
        machine = new VendingMachine();
        machine.restock(COLA, 2);
        machine.restock(GUM, 5);
    }

    @Test
    void insertingBeforeSelectingIsRefused() {
        assertThrows(IllegalStateException.class, () -> machine.insert(Coin.TEN));
        assertEquals(0, machine.coins(Coin.TEN));
    }

    @Test
    void anUnknownCodeIsRefused() {
        assertThrows(IllegalArgumentException.class, () -> machine.select("Z9"));
        assertEquals(0, machine.stock("Z9"));
    }

    @Test
    void selectingTwiceIsRefused() {
        machine.select("A1");
        assertThrows(IllegalStateException.class, () -> machine.select("C3"));
    }

    @Test
    void cancelWithNothingSelectedIsRefused() {
        assertThrows(IllegalStateException.class, () -> machine.cancel());
    }

    @Test
    void cancelWithoutCoinsReturnsNothingAndFreesTheMachine() {
        machine.select("A1");
        assertEquals(List.of(), machine.cancel());
        machine.select("C3");
        assertEquals(0, machine.balance());
    }

    @Test
    void oneBigCoinGetsChangeFromTheBox() {
        machine.loadCoins(Coin.FIVE, 1);
        machine.loadCoins(Coin.TWO, 1);
        machine.select("C3");

        Sale sale = machine.insert(Coin.TEN).orElseThrow();

        assertEquals(List.of(Coin.FIVE, Coin.TWO), sale.change());
        assertEquals(1, machine.coins(Coin.TEN));
        assertEquals(0, machine.coins(Coin.FIVE));
        assertEquals(0, machine.coins(Coin.TWO));
    }

    @Test
    void noExactChangeRefundsTheCoinsAndKeepsTheStock() {
        machine.select("C3");
        machine.insert(Coin.ONE);

        CannotMakeChangeException e =
                assertThrows(CannotMakeChangeException.class, () -> machine.insert(Coin.TEN));

        assertEquals(List.of(Coin.ONE, Coin.TEN), e.refund());
        assertEquals(5, machine.stock("C3"));
        assertEquals(0, machine.coins(Coin.TEN));
        assertEquals(0, machine.coins(Coin.ONE));
        assertEquals(0, machine.balance());
        machine.select("A1"); // ready for the next customer
    }

    @Test
    void coinsFromEarlierSalesAreUsedAsChange() {
        machine.select("C3");
        machine.insert(Coin.ONE);
        machine.insert(Coin.ONE);
        machine.insert(Coin.ONE);
        machine.select("C3");
        machine.insert(Coin.TWO);

        Sale sale = machine.insert(Coin.TWO).orElseThrow();

        assertEquals(List.of(Coin.ONE), sale.change());
        assertEquals(2, machine.coins(Coin.ONE));
        assertEquals(2, machine.coins(Coin.TWO));
    }

    @Test
    void paidCoinsStayInTheBox() {
        machine.select("A1");
        machine.insert(Coin.TEN);
        machine.insert(Coin.TEN);
        machine.insert(Coin.FIVE);

        assertEquals(2, machine.coins(Coin.TEN));
        assertEquals(1, machine.coins(Coin.FIVE));
        assertEquals(0, machine.balance());
    }

    @Test
    void cancelledCoinsDoNotStayInTheBox() {
        machine.select("A1");
        machine.insert(Coin.TEN);
        machine.cancel();

        assertEquals(0, machine.coins(Coin.TEN));
    }

    @Test
    void sellingTheLastItemMakesItSoldOut() {
        machine.select("A1");
        machine.insert(Coin.TEN);
        machine.insert(Coin.TEN);
        machine.insert(Coin.FIVE);
        machine.select("A1");
        machine.insert(Coin.TEN);
        machine.insert(Coin.TEN);
        machine.insert(Coin.FIVE);

        assertEquals(0, machine.stock("A1"));
        assertThrows(SoldOutException.class, () -> machine.select("A1"));
        assertThrows(IllegalStateException.class, () -> machine.insert(Coin.TEN));
    }

    @Test
    void restockingAddsToTheSlot() {
        machine.restock(COLA, 3);
        assertEquals(5, machine.stock("A1"));
    }

    @Test
    void adminWorkIsRefusedDuringASale() {
        machine.select("A1");
        machine.insert(Coin.TEN);

        assertThrows(IllegalStateException.class, () -> machine.restock(COLA, 1));
        assertThrows(IllegalStateException.class, () -> machine.loadCoins(Coin.ONE, 5));
        assertEquals(10, machine.balance());

        machine.cancel();
        machine.restock(COLA, 1);
        assertEquals(3, machine.stock("A1"));
    }

    @Test
    void aSoldOutSelectionLeavesNothingSelected() {
        machine.restock(new Product("B2", "Chips", 10), 0);
        assertThrows(SoldOutException.class, () -> machine.select("B2"));

        assertThrows(IllegalStateException.class, () -> machine.insert(Coin.TEN));
        machine.select("A1");
        assertTrue(machine.insert(Coin.TEN).isEmpty());
    }
}
