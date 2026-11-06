package parking;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;

/** A floor and its spots (made here, never shared). */
public class Floor {
    private final int number;
    private final List<ParkingSpot> spots = new CopyOnWriteArrayList<>();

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

    public void addChargingSpots(int count) {
        int existing = (int) spots.stream().filter(ParkingSpot::isCharging).count();
        for (int i = 1; i <= count; i++) {
            spots.add(new ParkingSpot(number + "-EV" + (existing + i), number, SpotSize.MEDIUM, true));
        }
    }

    /** Free normal (not charging) spots of this size. */
    public int freeSpots(SpotSize size) {
        int free = 0;
        for (ParkingSpot s : spots) if (!s.isCharging() && s.size() == size && s.isFree()) free++;
        return free;
    }

    public int freeChargingSpots() {
        int free = 0;
        for (ParkingSpot s : spots) if (s.isCharging() && s.isFree()) free++;
        return free;
    }
}
