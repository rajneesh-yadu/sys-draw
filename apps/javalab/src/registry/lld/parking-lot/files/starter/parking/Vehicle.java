package parking;

/** A vehicle, identified by its number plate. New vehicle types are new subclasses. */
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

    @Override
    public String toString() {
        return getClass().getSimpleName() + "(" + plate + ")";
    }
}
