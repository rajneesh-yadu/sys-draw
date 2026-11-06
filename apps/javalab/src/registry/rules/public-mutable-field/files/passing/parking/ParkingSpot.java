package parking;

public class ParkingSpot {
    public static final int MAX_NUMBER = 999;
    private final int number;
    private boolean occupied;

    public ParkingSpot(int number) {
        this.number = number;
    }

    public int getNumber() {
        return number;
    }

    public void occupy() {
        if (occupied) throw new IllegalStateException("taken");
        occupied = true;
    }
}
