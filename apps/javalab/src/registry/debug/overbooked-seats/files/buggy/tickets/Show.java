package tickets;

import java.util.ArrayList;
import java.util.List;

/** Sells numbered seats, first come first served. */
public final class Show {
    private final int capacity;
    private int sold;
    private final List<Integer> seats = new ArrayList<>();

    public Show(int capacity) {
        this.capacity = capacity;
    }

    /** Books the next free seat; returns its number, or -1 when sold out. */
    public int tryBook() {
        if (sold < capacity) {
            int seat = sold + 1;
            Thread.yield(); // printing the ticket takes a moment
            sold++;
            seats.add(seat);
            return seat;
        }
        return -1;
    }

    public int sold() {
        return sold;
    }

    public List<Integer> seats() {
        return List.copyOf(seats);
    }
}
