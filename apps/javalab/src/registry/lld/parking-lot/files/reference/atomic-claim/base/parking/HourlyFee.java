package parking;

import java.time.Duration;

/** The vehicle's own hourly rate per started hour. */
public class HourlyFee implements FeeStrategy {
    @Override
    public long fee(Vehicle vehicle, Duration parked) {
        return vehicle.hourlyRate() * FeeStrategy.startedHours(parked);
    }
}
