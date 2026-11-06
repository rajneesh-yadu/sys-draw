package parking;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

public class ParkingLot {
    private final List<Floor> floors = new ArrayList<>();

    public void addFloor(Floor floor) {
        floors.add(floor);
    }

    public Ticket park(Vehicle vehicle) {
        for (Floor floor : floors) {
            Optional<ParkingSpot> spot = floor.park(vehicle);
            if (spot.isPresent()) {
                return new Ticket(vehicle.plate(), spot.get().number());
            }
        }
        throw new IllegalStateException("No spot for " + vehicle.plate());
    }
}
