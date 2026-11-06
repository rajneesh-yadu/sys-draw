package ops;

import java.util.ArrayList;
import java.util.List;

public class ParkingLot {
    private final List<String> spots = new ArrayList<>();
    private final Notifier notifier;

    public ParkingLot(Notifier notifier) {
        this.notifier = notifier;
    }

    public void park(String plate) {
        spots.add(plate);
        notifier.send(plate, "parked");
    }

    public void unpark(String plate) {
        spots.remove(plate);
        notifier.send(plate, "left");
    }

    public int freeSpots() {
        return 100 - spots.size();
    }

    public boolean isFull() {
        return spots.size() >= 100;
    }
}
