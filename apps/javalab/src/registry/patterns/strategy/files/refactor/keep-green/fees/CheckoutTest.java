package fees;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

class CheckoutTest {
    @Test
    void hourly() {
        assertEquals(120, Checkout.forPlan("hourly").total(3));
    }

    @Test
    void flat() {
        assertEquals(100, Checkout.forPlan("flat").total(3));
    }

    @Test
    void firstHourFree() {
        assertEquals(0, Checkout.forPlan("first-hour-free").total(1));
        assertEquals(80, Checkout.forPlan("first-hour-free").total(3));
    }

    @Test
    void unknownPlansAreRejected() {
        assertThrows(IllegalArgumentException.class, () -> Checkout.forPlan("weekend").total(2));
    }
}
