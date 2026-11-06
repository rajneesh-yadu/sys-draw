package parking;

import java.time.Duration;

/** Decorator: pass holders park for free, everyone else pays what the wrapped strategy says. */
public class PassAwareFee implements FeeStrategy {
    private final FeeStrategy inner;
    private final MonthlyPasses passes;

    public PassAwareFee(FeeStrategy inner, MonthlyPasses passes) {
        this.inner = inner;
        this.passes = passes;
    }

    @Override
    public long fee(Vehicle vehicle, Duration parked) {
        return passes.has(vehicle.plate()) ? 0 : inner.fee(vehicle, parked);
    }
}
