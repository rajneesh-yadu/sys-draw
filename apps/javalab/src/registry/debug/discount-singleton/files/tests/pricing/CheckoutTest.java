package pricing;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import org.junit.jupiter.api.Test;

class CheckoutTest {

    @Test
    void appliesTheDiscount() {
        assertEquals(900, new Checkout(10).total(List.of(1000L)));
    }

    @Test
    void twoCheckoutsKeepTheirOwnDiscounts() {
        Checkout voucher = new Checkout(10);
        Checkout plain = new Checkout(0);
        assertEquals(900, voucher.total(List.of(1000L)));
        assertEquals(1000, plain.total(List.of(1000L)));
    }
}
