package parking;

import java.time.Duration;

/** Rate card price per started hour. */
public class HourlyFee implements FeeStrategy {
    private final RateCard rates;

    public HourlyFee(RateCard rates) {
        this.rates = rates;
    }

    @Override
    public long fee(Vehicle vehicle, Duration parked) {
        return rates.hourlyRate(vehicle) * FeeStrategy.startedHours(parked);
    }
}
