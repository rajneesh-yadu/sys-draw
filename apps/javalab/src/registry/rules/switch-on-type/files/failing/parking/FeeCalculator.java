package parking;

public class FeeCalculator {
    public int fee(Vehicle vehicle, int hours) {
        switch (vehicle.getType()) {
            case CAR:
                return 20 * hours;
            case BIKE:
                return 10 * hours;
            case TRUCK:
                return 40 * hours;
            default:
                throw new IllegalArgumentException("unknown vehicle");
        }
    }

    public String label(Object spot) {
        if (spot instanceof CompactSpot) {
            return "compact";
        } else if (spot instanceof LargeSpot) {
            return "large";
        }
        return "?";
    }
}
