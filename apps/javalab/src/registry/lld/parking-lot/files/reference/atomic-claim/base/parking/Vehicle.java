package parking;

/**
 * A vehicle, identified by its number plate. Each type knows its spot size and its hourly rate,
 * so a new vehicle type is one new class and nothing else changes.
 */
public abstract class Vehicle {
    private final String plate;

    protected Vehicle(String plate) {
        if (plate == null || plate.isBlank()) {
            throw new IllegalArgumentException("A vehicle needs a number plate");
        }
        this.plate = plate;
    }

    public String plate() {
        return plate;
    }

    /** The smallest spot this vehicle fits in. */
    public abstract SpotSize size();

    /** Price per started hour. */
    public abstract long hourlyRate();

    @Override
    public String toString() {
        return getClass().getSimpleName() + "(" + plate + ")";
    }
}
