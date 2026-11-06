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

/** Follow-up: a van is a new vehicle type (MEDIUM size, 30 per hour). */
class VanFollowUpTest {

    private MovableClock clock;
    private ParkingLot lot;

    @BeforeEach
    void setUp() {
        clock = new MovableClock(Instant.parse("2026-03-04T09:00:00Z"));
        lot = new ParkingLot(1, Map.of(SpotSize.SMALL, 1, SpotSize.MEDIUM, 1, SpotSize.LARGE, 1), clock);
    }

    @Test
    void aVanParksInAMediumSpot() {
        Vehicle van = new Van("VAN-1");

        assertEquals(SpotSize.MEDIUM, van.size());
        assertEquals(SpotSize.MEDIUM, lot.park(van).spotSize());
    }

    @Test
    void aVanPaysThirtyPerHour() {
        Ticket ticket = lot.park(new Van("VAN-1"));
        clock.advance(Duration.ofMinutes(90));

        assertEquals(60, lot.unpark(ticket).amount());
    }

    @Test
    void carsStillPayTheirOwnRate() {
        Ticket ticket = lot.park(new Car("C-1"));
        clock.advance(Duration.ofMinutes(90));

        assertEquals(40, lot.unpark(ticket).amount());
    }

    @Test
    void aVanFallsBackToALargeSpot() {
        lot.park(new Van("VAN-1"));

        assertEquals(SpotSize.LARGE, lot.park(new Van("VAN-2")).spotSize());
        assertThrows(LotFullException.class, () -> lot.park(new Van("VAN-3")));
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
