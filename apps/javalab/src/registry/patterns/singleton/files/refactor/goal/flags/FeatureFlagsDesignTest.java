package flags;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.lang.reflect.Constructor;
import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class FeatureFlagsDesignTest {
    /** Static fields of type FeatureFlags, in the class or a nested holder class. */
    private static List<Field> instanceFields() {
        List<Class<?>> owners = new ArrayList<>(List.of(FeatureFlags.class));
        owners.addAll(List.of(FeatureFlags.class.getDeclaredClasses()));
        List<Field> out = new ArrayList<>();
        for (Class<?> c : owners) {
            for (Field f : c.getDeclaredFields()) {
                if (Modifier.isStatic(f.getModifiers()) && f.getType() == FeatureFlags.class) out.add(f);
            }
        }
        return out;
    }

    @Test
    void theOneInstanceIsPublishedSafely() throws Exception {
        if (FeatureFlags.class.isEnum()) return;
        if (Modifier.isSynchronized(FeatureFlags.class.getMethod("getInstance").getModifiers())) return;
        List<Field> fields = instanceFields();
        assertFalse(fields.isEmpty(), "keep the instance in a static field (or a nested Holder class)");
        for (Field f : fields) {
            int m = f.getModifiers();
            assertTrue(
                    Modifier.isFinal(m) || Modifier.isVolatile(m),
                    f.getName() + " is assigned lazily without a lock: use a holder class (static final)");
        }
    }

    @Test
    void nobodyElseCanCreateOne() {
        for (Constructor<?> c : FeatureFlags.class.getDeclaredConstructors()) {
            assertTrue(Modifier.isPrivate(c.getModifiers()), "constructors stay private");
        }
    }
}
