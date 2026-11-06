package parking;

import java.util.List;
import java.util.Optional;

/**
 * Chargeable vehicles try a charging spot first. Then own size on the lowest floor first, then the
 * next bigger size. A lost race just moves on to the next spot.
 */
public class NearestFirstFinder implements SpotFinder {
    @Override
    public Optional<ParkingSpot> claim(List<Floor> floors, Vehicle vehicle) {
        if (vehicle instanceof Chargeable) {
            for (Floor floor : floors) {
                for (ParkingSpot spot : floor.spots()) {
                    if (spot.isCharging() && spot.isFree() && spot.tryClaim(vehicle)) return Optional.of(spot);
                }
            }
        }
        for (SpotSize size : SpotSize.values()) {
            if (size.compareTo(vehicle.size()) < 0) continue;
            for (Floor floor : floors) {
                for (ParkingSpot spot : floor.spots()) {
                    if (!spot.isCharging() && spot.size() == size && spot.isFree() && spot.tryClaim(vehicle)) {
                        return Optional.of(spot);
                    }
                }
            }
        }
        return Optional.empty();
    }
}
