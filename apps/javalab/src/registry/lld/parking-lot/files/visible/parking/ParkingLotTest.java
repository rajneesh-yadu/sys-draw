package parking;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Visible tests: run them with Test. More (hidden) tests run when you score your design. */
class ParkingLotTest {

    private MovableClock clock;
    private ParkingLot lot;

    @BeforeEach
    void setUp() {
        clock = new MovableClock(Instant.parse("2026-03-04T09:00:00Z"));
        lot = new ParkingLot(2, Map.of(SpotSize.SMALL, 2, SpotSize.MEDIUM, 2, SpotSize.LARGE, 1), clock);
    }

    @Test
    void parksACarInAMediumSpot() {
        Ticket ticket = lot.park(new Car("KA-01-1234"));

        assertNotNull(ticket.id());
        assertEquals("KA-01-1234", ticket.vehicle().plate());
        assertEquals(SpotSize.MEDIUM, ticket.spotSize());
        assertEquals(0, ticket.floor());
        assertEquals(clock.instant(), ticket.entryTime());
    }

    @Test
    void parkingAndUnparkingChangeTheFreeSpots() {
        assertEquals(4, lot.freeSpots(SpotSize.MEDIUM));
        Ticket ticket = lot.park(new Car("KA-01-1234"));
        assertEquals(3, lot.freeSpots(SpotSize.MEDIUM));
        assertEquals(1, lot.freeSpots(0, SpotSize.MEDIUM));

        lot.unpark(ticket);
        assertEquals(4, lot.freeSpots(SpotSize.MEDIUM));
    }

    @Test
    void chargesOneHourForAShortStay() {
        Ticket ticket = lot.park(new Car("KA-01-1234"));
        clock.advance(Duration.ofMinutes(30));

        Receipt receipt = lot.unpark(ticket);

        assertEquals(20, receipt.amount());
        assertEquals(clock.instant(), receipt.exitTime());
    }

    @Test
    void chargesEveryStartedHour() {
        Ticket ticket = lot.park(new Car("KA-01-1234"));
        clock.advance(Duration.ofMinutes(61));

        assertEquals(40, lot.unpark(ticket).amount());
    }

    @Test
    void refusesATruckWhenTheLargeSpotsAreFull() {
        lot.park(new Truck("TR-1"));
        lot.park(new Truck("TR-2"));

        assertThrows(LotFullException.class, () -> lot.park(new Truck("TR-3")));
    }

    /** A clock the test moves by hand. */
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
