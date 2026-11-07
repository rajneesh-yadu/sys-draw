package stock;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class WarehouseTest {

    @Test
    void smallEqualCounts() {
        Warehouse w = new Warehouse();
        w.receive("pen", 100);
        w.receive("ink", 100);
        assertTrue(w.sameStock("pen", "ink"));
    }

    @Test
    void largeEqualCounts() {
        Warehouse w = new Warehouse();
        w.receive("pen", 300);
        w.receive("pen", 200);
        w.receive("ink", 500);
        assertTrue(w.sameStock("pen", "ink"));
    }

    @Test
    void differentCounts() {
        Warehouse w = new Warehouse();
        w.receive("pen", 500);
        w.receive("ink", 501);
        assertFalse(w.sameStock("pen", "ink"));
    }
}
