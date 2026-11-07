package payments;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.fail;

import java.lang.reflect.Field;
import org.junit.jupiter.api.Test;

class CheckoutDesignTest {
    private static Class<?> type(String name) {
        try {
            return Class.forName("payments." + name);
        } catch (ClassNotFoundException e) {
            return fail("add payments." + name);
        }
    }

    @Test
    void theAdapterTranslatesToTheVendorSdk() {
        Class<?> gateway = type("PaymentGateway");
        Class<?> adapter = type("LegacyPayAdapter");
        assertTrue(gateway.isInterface(), "PaymentGateway is an interface");
        assertTrue(gateway.isAssignableFrom(adapter), "LegacyPayAdapter implements PaymentGateway");
        assertDoesNotThrow(() -> adapter.getConstructor(LegacyPayClient.class), "LegacyPayAdapter wraps a LegacyPayClient");
    }

    @Test
    void checkoutOnlyKnowsTheGateway() {
        boolean found = false;
        for (Field f : Checkout.class.getDeclaredFields()) {
            assertNotEquals(LegacyPayClient.class, f.getType(), "Checkout should not hold the vendor SDK");
            found |= f.getType().getSimpleName().equals("PaymentGateway");
        }
        assertTrue(found, "Checkout keeps a PaymentGateway field");
        assertEquals(1, Checkout.class.getDeclaredFields().length);
    }
}
