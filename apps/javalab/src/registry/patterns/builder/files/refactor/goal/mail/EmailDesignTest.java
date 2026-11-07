package mail;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.fail;

import java.lang.reflect.Constructor;
import java.lang.reflect.Modifier;
import org.junit.jupiter.api.Test;

class EmailDesignTest {
    @Test
    void emailsAreBuiltOnlyThroughTheBuilder() {
        for (Constructor<?> c : Email.class.getDeclaredConstructors()) {
            assertTrue(Modifier.isPrivate(c.getModifiers()), "make every Email constructor private");
        }
    }

    @Test
    void aNestedBuilderBuildsTheEmail() throws Exception {
        for (Class<?> nested : Email.class.getDeclaredClasses()) {
            if (nested.getSimpleName().equals("Builder")) {
                assertEquals(Email.class, nested.getMethod("build").getReturnType());
                return;
            }
        }
        fail("add a nested Email.Builder with build()");
    }
}
