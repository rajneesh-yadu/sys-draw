package parking;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;

/** A floor and its spots (made here, never shared). */
public class Floor {
    private final int number;
    private final List<ParkingSpot> spots = new ArrayList<>();

    public Floor(int number, Map<SpotSize, Integer> spotsPerSize) {
        this.number = number;
        for (SpotSize size : SpotSize.values()) {
            for (int i = 1; i <= spotsPerSize.getOrDefault(size, 0); i++) {
                spots.add(new ParkingSpot(number + "-" + size.name().charAt(0) + i, number, size));
            }
        }
    }

    public int number() {
        return number;
    }

    public List<ParkingSpot> spots() {
        return Collections.unmodifiableList(spots);
    }

    public int freeSpots(SpotSize size) {
        int free = 0;
        for (ParkingSpot s : spots) if (s.size() == size && s.isFree()) free++;
        return free;
    }
}
