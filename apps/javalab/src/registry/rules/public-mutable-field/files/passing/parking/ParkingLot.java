package parking;

import java.util.ArrayList;
import java.util.List;

public class ParkingLot {
    private final List<ParkingSpot> spots = new ArrayList<>();

    public List<ParkingSpot> getSpots() {
        return List.copyOf(spots);
    }
}
