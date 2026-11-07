package shop;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import org.junit.jupiter.api.Test;

class CheckoutTest {
    @Test
    void anOrderIsChargedShippedAndConfirmed() {
        Notifications notifications = new Notifications();
        String result = Shop.controller(notifications).checkout("asha", "sku-lamp", 149900, "Pune");
        assertEquals("txn-asha-149900 / ship sku-lamp to Pune", result);
        assertEquals(List.of("asha: order confirmed txn-asha-149900"), notifications.sent());
    }

    @Test
    void theLastItemCanOnlyBeSoldOnce() {
        CheckoutController controller = Shop.controller(new Notifications());
        controller.checkout("asha", "sku-lamp", 149900, "Pune");
        assertEquals("out of stock: sku-lamp", controller.checkout("ravi", "sku-lamp", 149900, "Delhi"));
    }
}
