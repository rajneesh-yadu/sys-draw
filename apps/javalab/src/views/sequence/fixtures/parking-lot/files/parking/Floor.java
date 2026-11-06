package parking;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

public class Floor {
    private final List<ParkingSpot> spots = new ArrayList<>();

    public Floor(int level, int... spotSizes) {
        for (int i = 0; i < spotSizes.length; i++) {
            spots.add(new ParkingSpot(level * 100 + i + 1, spotSizes[i]));
        }
    }

    public Optional<ParkingSpot> park(Vehicle vehicle) {
        for (ParkingSpot spot : spots) {
            if (spot.canFit(vehicle)) {
                spot.assign(vehicle);
                return Optional.of(spot);
            }
        }
        return Optional.empty();
    }
}
