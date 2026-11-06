package parking;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

public class ParkingLot {
    public static final int CAPACITY = 100;
    private static final AtomicInteger NEXT_ID = new AtomicInteger();
    private final int id;
    private int occupied;
    private final List<String> history = new ArrayList<>();

    public ParkingLot() {
        this.id = NEXT_ID.incrementAndGet();
    }

    public void park(String plate) {
        occupied++;
        history.add(plate);
    }

    public int id() {
        return id;
    }
}
