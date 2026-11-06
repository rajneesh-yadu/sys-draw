package parking;

import java.util.Map;

/** Hourly rate per vehicle type. A new vehicle type adds one line here. */
public class RateCard {
    private final Map<Class<? extends Vehicle>, Long> hourly =
            Map.of(Bike.class, 10L, Car.class, 20L, Truck.class, 40L, Van.class, 30L,
                    ElectricCar.class, 20L);

    public long hourlyRate(Vehicle vehicle) {
        Long rate = hourly.get(vehicle.getClass());
        if (rate == null) throw new IllegalArgumentException("No rate for " + vehicle);
        return rate;
    }
}
