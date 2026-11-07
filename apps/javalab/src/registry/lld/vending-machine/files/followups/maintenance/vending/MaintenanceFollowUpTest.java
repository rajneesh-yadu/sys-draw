package vending;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Follow-up: a maintenance mode that closes the machine to customers. */
class MaintenanceFollowUpTest {

    private static final Product COLA = new Product("A1", "Cola", 25);
    private VendingMachine machine;

    @BeforeEach
    void setUp() {
        machine = new VendingMachine();
        machine.restock(COLA, 2);
    }

    @Test
    void customersAreRefusedDuringMaintenance() {
        machine.startMaintenance();

        assertThrows(IllegalStateException.class, () -> machine.select("A1"));
        assertThrows(IllegalStateException.class, () -> machine.insert(Coin.TEN));
        assertThrows(IllegalStateException.class, () -> machine.cancel());
    }

    @Test
    void adminWorkIsAllowedDuringMaintenance() {
        machine.startMaintenance();
        machine.restock(COLA, 3);
        machine.loadCoins(Coin.ONE, 4);

        assertEquals(5, machine.stock("A1"));
        assertEquals(4, machine.coins(Coin.ONE));
    }

    @Test
    void maintenanceCannotStartDuringASale() {
        machine.select("A1");
        machine.insert(Coin.TEN);

        assertThrows(IllegalStateException.class, () -> machine.startMaintenance());
        assertEquals(10, machine.balance());
    }

    @Test
    void endingMaintenanceReopensTheMachine() {
        machine.startMaintenance();
        machine.endMaintenance();

        machine.select("A1");
        assertTrue(machine.insert(Coin.TEN).isEmpty());
    }

    @Test
    void startAndEndMustAlternate() {
        assertThrows(IllegalStateException.class, () -> machine.endMaintenance());
        machine.startMaintenance();
        assertThrows(IllegalStateException.class, () -> machine.startMaintenance());
    }
}
