package parking;

import java.util.HashMap;
import java.util.Map;

/** Issues tickets on entry and frees the spot when the ticket is handed in. */
public final class ParkingLot {
    private final Map<String, Ticket> active = new HashMap<>();
    private int next = 1;

    public Ticket park(String plate) {
        Ticket ticket = new Ticket("T" + next++, plate);
        active.put(ticket.id(), ticket);
        return ticket;
    }

    /** Hands in a ticket; returns the plate of the car that leaves. */
    public String unpark(String ticketId) {
        Ticket ticket = active.remove(ticketId);
        if (ticket == null) {
            throw new IllegalArgumentException("Unknown or already used ticket " + ticketId);
        }
        return ticket.plate();
    }

    public int parkedCars() {
        return active.size();
    }
}
