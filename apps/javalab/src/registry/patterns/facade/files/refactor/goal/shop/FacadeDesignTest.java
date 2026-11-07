package shop;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.fail;

import java.lang.reflect.Field;
import org.junit.jupiter.api.Test;

class FacadeDesignTest {
    private static Class<?> facade() {
        try {
            return Class.forName("shop.OrderFacade");
        } catch (ClassNotFoundException e) {
            return fail("add shop.OrderFacade");
        }
    }

    @Test
    void theFacadeOffersOneCallForTheWholeOrder() {
        assertDoesNotThrow(
                () -> facade().getMethod("placeOrder", String.class, String.class, long.class, String.class),
                "add OrderFacade.placeOrder(customer, sku, paise, address)");
    }

    @Test
    void theControllerOnlyTalksToTheFacade() {
        Class<?> facade = facade();
        Field[] fields = CheckoutController.class.getDeclaredFields();
        assertEquals(1, fields.length, "CheckoutController keeps only the facade");
        assertEquals(facade, fields[0].getType());
    }
}
