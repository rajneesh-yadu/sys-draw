package parking;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Follow-up: EV charging spots. addChargingSpots(floor, n) adds n MEDIUM charging spots to a
 * floor. An ElectricCar (MEDIUM, 20 per hour) takes a free charging spot first (lowest floor),
 * else a normal spot like a car, and pays 15 more per started hour when it charged. Other vehicles
 * never use charging spots, and freeSpots(...) counts only normal spots.
 */
class EvChargingFollowUpTest {

    private MovableClock clock;
    private ParkingLot lot;

    @BeforeEach
    void setUp() {
        clock = new MovableClock(Instant.parse("2026-03-04T09:00:00Z"));
        lot = new ParkingLot(2, Map.of(SpotSize.SMALL, 0, SpotSize.MEDIUM, 1, SpotSize.LARGE, 0), clock);
        lot.addChargingSpots(1, 1);
    }

    @Test
    void anElectricCarTakesAChargingSpot() {
        Ticket ticket = lot.park(new ElectricCar("EV-1"));

        assertEquals(1, ticket.floor());
        assertEquals(SpotSize.MEDIUM, ticket.spotSize());
        assertEquals(0, lot.freeChargingSpots());
        assertEquals(2, lot.freeSpots(SpotSize.MEDIUM));
    }

    @Test
    void chargingCostsExtra() {
        Ticket ticket = lot.park(new ElectricCar("EV-1"));
        clock.advance(Duration.ofMinutes(100));

        assertEquals(70, lot.unpark(ticket).amount());
        assertEquals(1, lot.freeChargingSpots());
    }

    @Test
    void withNoChargingSpotFreeItParksLikeACar() {
        lot.park(new ElectricCar("EV-1"));
        Ticket second = lot.park(new ElectricCar("EV-2"));
        clock.advance(Duration.ofMinutes(100));

        assertEquals(0, second.floor());
        assertEquals(40, lot.unpark(second).amount());
    }

    @Test
    void otherCarsNeverUseChargingSpots() {
        lot.park(new Car("C-1"));
        lot.park(new Car("C-2"));

        assertThrows(LotFullException.class, () -> lot.park(new Car("C-3")));
        assertEquals(1, lot.freeChargingSpots());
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
