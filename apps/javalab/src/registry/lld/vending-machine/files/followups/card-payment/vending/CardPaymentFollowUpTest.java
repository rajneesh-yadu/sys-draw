package vending;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Follow-up: pay by card instead of coins. */
class CardPaymentFollowUpTest {

    private static final Product COLA = new Product("A1", "Cola", 25);
    private VendingMachine machine;
    private final List<Integer> charged = new ArrayList<>();
    private boolean approve = true;

    @BeforeEach
    void setUp() {
        machine = new VendingMachine();
        machine.restock(COLA, 2);
        machine.connectCardReader(amount -> {
            charged.add(amount);
            return approve;
        });
    }

    @Test
    void anApprovedCardBuysTheProduct() {
        machine.select("A1");

        Sale sale = machine.payByCard();

        assertEquals(COLA, sale.product());
        assertEquals(List.of(), sale.change());
        assertEquals(List.of(25), charged);
        assertEquals(1, machine.stock("A1"));
        machine.select("A1"); // ready again
    }

    @Test
    void aDeclinedCardKeepsTheSelection() {
        approve = false;
        machine.select("A1");

        assertThrows(PaymentDeclinedException.class, () -> machine.payByCard());

        assertEquals(2, machine.stock("A1"));
        approve = true;
        assertEquals(COLA, machine.payByCard().product());
    }

    @Test
    void cardPaymentNeedsASelection() {
        assertThrows(IllegalStateException.class, () -> machine.payByCard());
        assertEquals(List.of(), charged);
    }

    @Test
    void cardAndCoinsDoNotMix() {
        machine.select("A1");
        machine.insert(Coin.TEN);

        assertThrows(IllegalStateException.class, () -> machine.payByCard());
        assertEquals(List.of(), charged);
        assertEquals(List.of(Coin.TEN), machine.cancel());
    }

    @Test
    void noReaderNoCardPayment() {
        VendingMachine plain = new VendingMachine();
        plain.restock(COLA, 1);
        plain.select("A1");

        assertThrows(IllegalStateException.class, () -> plain.payByCard());
    }
}
