package parking;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/** A floor owns its spots: they are made here and never shared. */
public class Floor {
    private final int number;
    private final List<ParkingSpot> spots = new ArrayList<>();

    public Floor(int number, Map<SpotSize, Integer> spotsPerSize) {
        this.number = number;
        for (SpotSize size : SpotSize.values()) {
            int count = spotsPerSize.getOrDefault(size, 0);
            for (int i = 1; i <= count; i++) {
                spots.add(new ParkingSpot(number + "-" + size.name().charAt(0) + i, number, size));
            }
        }
    }

    public int number() {
        return number;
    }

    public void addChargingSpots(int count) {
        int existing = (int) spots.stream().filter(ParkingSpot::isCharging).count();
        for (int i = 1; i <= count; i++) {
            spots.add(new ParkingSpot(number + "-EV" + (existing + i), number, SpotSize.MEDIUM, true));
        }
    }

    /** The first free normal spot of exactly this size. */
    public Optional<ParkingSpot> freeSpot(SpotSize size) {
        return spots.stream().filter(s -> !s.isCharging() && s.size() == size && s.isFree()).findFirst();
    }

    public int freeSpots(SpotSize size) {
        return (int) spots.stream().filter(s -> !s.isCharging() && s.size() == size && s.isFree()).count();
    }

    public Optional<ParkingSpot> freeChargingSpot() {
        return spots.stream().filter(s -> s.isCharging() && s.isFree()).findFirst();
    }

    public int freeChargingSpots() {
        return (int) spots.stream().filter(s -> s.isCharging() && s.isFree()).count();
    }

    public List<ParkingSpot> spots() {
        return Collections.unmodifiableList(spots);
    }
}
