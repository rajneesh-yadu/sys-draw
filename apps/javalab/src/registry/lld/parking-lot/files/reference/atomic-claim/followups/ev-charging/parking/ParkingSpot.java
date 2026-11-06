package parking;

import java.util.concurrent.atomic.AtomicReference;

/** One spot. Claiming is a compare-and-set, so two gates can never take the same spot. */
public class ParkingSpot {
    private final String id;
    private final int floor;
    private final SpotSize size;
    private final boolean charging;
    private final AtomicReference<Vehicle> occupant = new AtomicReference<>();

    public ParkingSpot(String id, int floor, SpotSize size) {
        this(id, floor, size, false);
    }

    public ParkingSpot(String id, int floor, SpotSize size, boolean charging) {
        this.id = id;
        this.floor = floor;
        this.size = size;
        this.charging = charging;
    }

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
        return occupant.get() == null;
    }

    public boolean canFit(Vehicle vehicle) {
        return size.compareTo(vehicle.size()) >= 0;
    }

    /** Take the spot if it is still free; false when another gate was faster. */
    public boolean tryClaim(Vehicle vehicle) {
        return occupant.compareAndSet(null, vehicle);
    }

    public void release() {
        occupant.set(null);
    }
}
