package cloud;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.fail;

import java.lang.reflect.Method;
import java.util.Set;
import java.util.TreeSet;
import org.junit.jupiter.api.Test;

class CloudKitDesignTest {
    private static Class<?> type(String name) {
        try {
            return Class.forName("cloud." + name);
        } catch (ClassNotFoundException e) {
            return fail("add cloud." + name);
        }
    }

    @Test
    void cloudKitCreatesTheWholeFamily() {
        Class<?> kit = type("CloudKit");
        assertTrue(kit.isInterface(), "CloudKit is an interface");
        Set<String> made = new TreeSet<>();
        for (Method m : kit.getMethods()) made.add(m.getReturnType().getSimpleName());
        assertEquals(Set.of("BlobStore", "MessageQueue"), made, "one create method per product");
    }

    @Test
    void oneKitPerEnvironment() {
        Class<?> kit = type("CloudKit");
        for (String name : new String[] {"AwsKit", "LocalKit"}) {
            assertTrue(kit.isAssignableFrom(type(name)), name + " implements CloudKit");
        }
    }

    @Test
    void thePipelineTakesAKit() {
        assertDoesNotThrow(() -> UploadPipeline.class.getConstructor(type("CloudKit")), "add UploadPipeline(CloudKit)");
    }
}
