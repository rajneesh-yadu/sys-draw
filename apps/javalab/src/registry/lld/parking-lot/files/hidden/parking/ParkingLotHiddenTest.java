package parking;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class ParkingLotHiddenTest {

    private MovableClock clock;
    private ParkingLot lot;

    @BeforeEach
    void setUp() {
        clock = new MovableClock(Instant.parse("2026-03-04T09:00:00Z"));
        lot = new ParkingLot(2, Map.of(SpotSize.SMALL, 1, SpotSize.MEDIUM, 1, SpotSize.LARGE, 1), clock);
    }

    @Test
    void fillsTheLowestFloorFirst() {
        assertEquals(0, lot.park(new Bike("B-1")).floor());
        assertEquals(1, lot.park(new Bike("B-2")).floor());
    }

    @Test
    void takesABiggerSpotOnlyWhenItsOwnSizeIsFullEverywhere() {
        lot.park(new Bike("B-1"));
        lot.park(new Bike("B-2"));

        Ticket third = lot.park(new Bike("B-3"));

        assertEquals(SpotSize.MEDIUM, third.spotSize());
        assertEquals(0, third.floor());
        assertEquals(0, lot.freeSpots(SpotSize.SMALL));
        assertEquals(1, lot.freeSpots(SpotSize.MEDIUM));
    }

    @Test
    void aCarCanUseALargeSpotButNeverASmallOne() {
        lot.park(new Car("C-1"));
        lot.park(new Car("C-2"));
        assertEquals(SpotSize.LARGE, lot.park(new Car("C-3")).spotSize());
        lot.park(new Car("C-4"));

        assertThrows(LotFullException.class, () -> lot.park(new Car("C-5")));
        assertEquals(2, lot.freeSpots(SpotSize.SMALL));
    }

    @Test
    void aTruckNeedsALargeSpot() {
        lot.park(new Truck("T-1"));
        lot.park(new Truck("T-2"));

        assertThrows(LotFullException.class, () -> lot.park(new Truck("T-3")));
        assertEquals(2, lot.freeSpots(SpotSize.MEDIUM));
    }

    @Test
    void aFreedSpotIsUsedAgain() {
        Ticket first = lot.park(new Truck("T-1"));
        lot.park(new Truck("T-2"));
        lot.unpark(first);

        Ticket again = lot.park(new Truck("T-3"));

        assertEquals(first.spotId(), again.spotId());
    }

    @Test
    void ticketsAndSpotsAreUnique() {
        Set<String> tickets = new HashSet<>();
        Set<String> spots = new HashSet<>();
        for (int i = 0; i < 6; i++) {
            Ticket t = lot.park(new Bike("B-" + i));
            tickets.add(t.id());
            spots.add(t.spotId());
        }
        assertEquals(6, tickets.size());
        assertEquals(6, spots.size());
    }

    @Test
    void theSameVehicleCannotParkTwice() {
        lot.park(new Car("C-1"));

        assertThrows(IllegalStateException.class, () -> lot.park(new Car("C-1")));
    }

    @Test
    void aVehicleCanParkAgainAfterLeaving() {
        Ticket first = lot.park(new Car("C-1"));
        lot.unpark(first);

        Ticket second = lot.park(new Car("C-1"));

        assertNotEquals(first.id(), second.id());
    }

    @Test
    void aTicketCanBeUsedOnlyOnce() {
        Ticket ticket = lot.park(new Car("C-1"));
        lot.unpark(ticket);

        assertThrows(IllegalArgumentException.class, () -> lot.unpark(ticket));
        assertEquals(2, lot.freeSpots(SpotSize.MEDIUM));
    }

    @Test
    void refusesAnUnknownTicket() {
        Ticket fake = new Ticket("nope", new Car("C-9"), 0, "nowhere", SpotSize.MEDIUM, clock.instant());

        assertThrows(IllegalArgumentException.class, () -> lot.unpark(fake));
    }

    @Test
    void chargesAtLeastOneHour() {
        Ticket ticket = lot.park(new Bike("B-1"));

        assertEquals(10, lot.unpark(ticket).amount());
    }

    @Test
    void exactHoursAreNotRoundedUp() {
        Ticket ticket = lot.park(new Car("C-1"));
        clock.advance(Duration.ofHours(2));

        assertEquals(40, lot.unpark(ticket).amount());
    }

    @Test
    void ratesDependOnTheVehicleNotTheSpot() {
        lot.park(new Bike("B-1"));
        lot.park(new Bike("B-2"));
        Ticket bikeInMedium = lot.park(new Bike("B-3"));
        Ticket truck = lot.park(new Truck("T-1"));
        clock.advance(Duration.ofMinutes(150));

        assertEquals(30, lot.unpark(bikeInMedium).amount());
        assertEquals(120, lot.unpark(truck).amount());
    }

    @Test
    void countsFreeSpotsPerFloor() {
        lot.park(new Truck("T-1"));

        assertEquals(0, lot.freeSpots(0, SpotSize.LARGE));
        assertEquals(1, lot.freeSpots(1, SpotSize.LARGE));
        assertEquals(1, lot.freeSpots(SpotSize.LARGE));
    }

    static final class MovableClock extends Clock {
        private Instant now;

        MovableClock(Instant start) {
            this.now = start;
        }

        void advance(Duration d) {
            now = now.plus(d);
        }

        @Override
        public Instant instant() {
            return now;
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }
    }
}
