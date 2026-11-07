package flags;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class FeatureFlagsTest {
    @Test
    void everyCallerGetsTheSameFlags() {
        assertSame(FeatureFlags.getInstance(), FeatureFlags.getInstance());
    }

    @Test
    void aFlagSwitchedOnIsSeenEverywhere() {
        FeatureFlags.getInstance().set("dark-mode", true);
        assertTrue(FeatureFlags.getInstance().isOn("dark-mode"));
    }

    @Test
    void unknownFlagsAreOff() {
        assertFalse(FeatureFlags.getInstance().isOn("no-such-flag"));
    }
}
