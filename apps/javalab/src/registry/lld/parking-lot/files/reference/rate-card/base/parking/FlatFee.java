package parking;

import java.time.Duration;

/** One price per visit, whatever the time (events, weekends). */
public class FlatFee implements FeeStrategy {
    private final long amount;

    public FlatFee(long amount) {
        this.amount = amount;
    }

    @Override
    public long fee(Vehicle vehicle, Duration parked) {
        return amount;
    }
}
