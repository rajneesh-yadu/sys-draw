package payments;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class CheckoutTest {
    @Test
    void aPositiveAmountIsPaid() {
        assertEquals("paid 1001", new Checkout().pay("1001", 49900));
    }

    @Test
    void zeroIsDeclined() {
        assertEquals("declined 1002", new Checkout().pay("1002", 0));
    }
}
