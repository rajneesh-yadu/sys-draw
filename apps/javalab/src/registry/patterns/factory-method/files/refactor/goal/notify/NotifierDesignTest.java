package notify;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.fail;

import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import org.junit.jupiter.api.Test;

class NotifierDesignTest {
    private static Class<?> type(String name) {
        try {
            return Class.forName("notify." + name);
        } catch (ClassNotFoundException e) {
            return fail("add class notify." + name);
        }
    }

    @Test
    void notifierDeclaresAnAbstractFactoryMethod() throws Exception {
        assertTrue(Modifier.isAbstract(Notifier.class.getModifiers()), "make Notifier abstract");
        Method create = Notifier.class.getDeclaredMethod("createChannel");
        assertTrue(Modifier.isAbstract(create.getModifiers()), "createChannel() is abstract");
        assertEquals(Channel.class, create.getReturnType(), "createChannel() returns a Channel");
    }

    @Test
    void eachSubclassPicksItsChannel() {
        for (String name : new String[] {"EmailNotifier", "SmsNotifier"}) {
            assertEquals(Notifier.class, type(name).getSuperclass(), name + " extends Notifier");
        }
    }
}
