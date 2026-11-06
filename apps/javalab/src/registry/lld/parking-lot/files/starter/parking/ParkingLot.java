package parking;

import java.time.Clock;
import java.util.Map;

/**
 * The parking lot. The tests use only this class's public methods (and the vehicle, ticket and
 * receipt types), so keep these signatures. Everything behind them is your design: add the
 * classes you need (floors, spots, pricing, display boards...).
 *
 * <p>Rules (the clarifying-question defaults):
 *
 * <ul>
 *   <li>Floors are numbered from 0. Every floor has {@code spotsPerFloor} spots of each size.
 *   <li>A vehicle parks in a free spot of its own size, lowest floor first. Only when no spot of
 *       its size is free anywhere does it take the next bigger size (again lowest floor first).
 *       No fitting spot: {@link LotFullException}.
 *   <li>A vehicle that is already parked can't park again: {@link IllegalStateException}.
 *   <li>The fee is per started hour, at least one hour: bike 10, car 20, truck 40 per hour.
 *   <li>Unparking an unknown ticket, or the same ticket twice: {@link IllegalArgumentException}.
 *   <li>Several gates park and unpark at the same time: two vehicles never get the same spot.
 * </ul>
 */
public class ParkingLot {

    public ParkingLot(int floors, Map<SpotSize, Integer> spotsPerFloor, Clock clock) {
        throw new UnsupportedOperationException("TODO: build the floors and spots");
    }

    /** Park the vehicle in the best free spot and return its ticket. */
    public Ticket park(Vehicle vehicle) {
        throw new UnsupportedOperationException("TODO: park");
    }

    /** Free the ticket's spot and charge the fee for the time parked. */
    public Receipt unpark(Ticket ticket) {
        throw new UnsupportedOperationException("TODO: unpark");
    }

    /** Free spots of this size on all floors. */
    public int freeSpots(SpotSize size) {
        throw new UnsupportedOperationException("TODO: free spots");
    }

    /** Free spots of this size on one floor. */
    public int freeSpots(int floor, SpotSize size) {
        throw new UnsupportedOperationException("TODO: free spots on a floor");
    }
}
