package parking;

import java.util.List;
import java.util.Optional;

/** Own size on the lowest floor first, then the next bigger size. Retries lost races. */
public class NearestFirstFinder implements SpotFinder {
    @Override
    public Optional<ParkingSpot> claim(List<Floor> floors, Vehicle vehicle) {
        for (SpotSize size : SpotSize.values()) {
            if (size.compareTo(vehicle.size()) < 0) continue;
            for (Floor floor : floors) {
                for (ParkingSpot spot : floor.spots()) {
                    if (spot.size() == size && spot.isFree() && spot.tryClaim(vehicle)) {
                        return Optional.of(spot);
                    }
                }
            }
        }
        return Optional.empty();
    }
}
