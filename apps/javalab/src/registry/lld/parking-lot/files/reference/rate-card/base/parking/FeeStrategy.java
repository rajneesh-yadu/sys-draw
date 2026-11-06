package parking;

import java.time.Duration;

/** How much a stay costs. Pricing rules are new implementations, not edits to the lot. */
public interface FeeStrategy {
    long fee(Vehicle vehicle, Duration parked);

    /** Started hours, at least one. */
    static long startedHours(Duration parked) {
        long seconds = Math.max(0, parked.getSeconds() + (parked.getNano() > 0 ? 1 : 0));
        return Math.max(1, (seconds + 3599) / 3600);
    }
}
