package parking;

public class ParkingSpot {
    private final int number;
    private final int size;
    private Vehicle parked;

    public ParkingSpot(int number, int size) {
        this.number = number;
        this.size = size;
    }

    public boolean canFit(Vehicle vehicle) {
        return parked == null && vehicle.size() <= size;
    }

    public void assign(Vehicle vehicle) {
        parked = vehicle;
    }

    public int number() {
        return number;
    }
}
