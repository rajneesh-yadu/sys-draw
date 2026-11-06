package parking;

import java.util.List;
import java.util.Optional;

/** Which spot a vehicle gets. Finders claim the spot they return. */
public interface SpotFinder {
    Optional<ParkingSpot> claim(List<Floor> floors, Vehicle vehicle);
}
