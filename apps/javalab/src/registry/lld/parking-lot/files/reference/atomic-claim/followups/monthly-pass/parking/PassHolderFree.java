package parking;

import java.time.Duration;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/** Decorator: plates with a monthly pass pay nothing. */
public class PassHolderFree implements FeeStrategy {
    private final FeeStrategy inner;
    private final Set<String> passes = ConcurrentHashMap.newKeySet();

    public PassHolderFree(FeeStrategy inner) {
        this.inner = inner;
    }

    public void addPass(String plate) {
        passes.add(plate);
    }

    @Override
    public long fee(Vehicle vehicle, Duration parked) {
        return passes.contains(vehicle.plate()) ? 0 : inner.fee(vehicle, parked);
    }
}
