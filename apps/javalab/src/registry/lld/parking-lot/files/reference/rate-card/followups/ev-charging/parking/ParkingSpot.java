package parking;

/** One spot. Only the lot changes it, under the lot's lock. */
public class ParkingSpot {
    private final String id;
    private final int floor;
    private final SpotSize size;
    private final boolean charging;
    private Vehicle occupant;

    public ParkingSpot(String id, int floor, SpotSize size) {
        this(id, floor, size, false);
    }

    public ParkingSpot(String id, int floor, SpotSize size, boolean charging) {
        this.id = id;
        this.floor = floor;
        this.size = size;
        this.charging = charging;
    }

    /** An EV charging spot: only chargeable vehicles use it. */
    public boolean isCharging() {
        return charging;
    }

    public String id() {
        return id;
    }

    public int floor() {
        return floor;
    }

    public SpotSize size() {
        return size;
    }

    public boolean isFree() {
        return occupant == null;
    }

    /** A vehicle fits a spot of its own size or bigger. */
    public boolean canFit(Vehicle vehicle) {
        return size.compareTo(vehicle.size()) >= 0;
    }

    void occupy(Vehicle vehicle) {
        if (!isFree()) throw new IllegalStateException("Spot " + id + " is taken");
        occupant = vehicle;
    }

    void free() {
        occupant = null;
    }
}
