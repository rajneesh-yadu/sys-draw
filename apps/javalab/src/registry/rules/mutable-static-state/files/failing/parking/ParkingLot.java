package parking;

import java.util.ArrayList;
import java.util.List;

public class ParkingLot {
    private static int occupied;
    private static final List<String> history = new ArrayList<>();

    public void park(String plate) {
        occupied++;
        history.add(plate);
    }

    public void unpark(String plate) {
        occupied--;
    }
}
