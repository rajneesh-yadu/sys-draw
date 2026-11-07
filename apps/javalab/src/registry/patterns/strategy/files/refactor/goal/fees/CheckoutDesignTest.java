package fees;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.fail;

import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import org.junit.jupiter.api.Test;

class CheckoutDesignTest {
    @Test
    void checkoutHoldsAFeeStrategyNotAPlanName() throws Exception {
        Class<?> strategy;
        try {
            strategy = Class.forName("fees.FeeStrategy");
        } catch (ClassNotFoundException e) {
            fail("add the fees.FeeStrategy interface");
            return;
        }
        assertTrue(strategy.isInterface(), "FeeStrategy is an interface");
        boolean holdsStrategy = false;
        for (Field f : Checkout.class.getDeclaredFields()) {
            if (Modifier.isStatic(f.getModifiers())) continue;
            assertTrue(f.getType() != String.class, "Checkout should not keep the plan name (" + f.getName() + ")");
            holdsStrategy |= f.getType() == strategy;
        }
        assertTrue(holdsStrategy, "Checkout keeps a FeeStrategy field");
    }
}
