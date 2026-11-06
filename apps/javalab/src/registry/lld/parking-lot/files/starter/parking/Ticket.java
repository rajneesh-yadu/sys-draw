package parking;

import java.time.Instant;

/**
 * What the driver gets at the entry gate. {@code floor} counts from 0 (the ground floor);
 * {@code spotId} is unique in the whole lot; {@code spotSize} is the size of the spot used.
 */
public record Ticket(
        String id, Vehicle vehicle, int floor, String spotId, SpotSize spotSize, Instant entryTime) {}
