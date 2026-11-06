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

/** Follow-up: monthly passes. A vehicle with a pass parks for free; passes reserve no spot. */
class MonthlyPassFollowUpTest {

    private MovableClock clock;
    private ParkingLot lot;

    @BeforeEach
    void setUp() {
        clock = new MovableClock(Instant.parse("2026-03-04T09:00:00Z"));
        lot = new ParkingLot(1, Map.of(SpotSize.SMALL, 1, SpotSize.MEDIUM, 1, SpotSize.LARGE, 1), clock);
    }

    @Test
    void aPassHolderPaysNothing() {
        lot.addMonthlyPass("C-PASS");
        Ticket ticket = lot.park(new Car("C-PASS"));
        clock.advance(Duration.ofHours(5));

        assertEquals(0, lot.unpark(ticket).amount());
    }

    @Test
    void othersStillPay() {
        lot.addMonthlyPass("C-PASS");
        Ticket ticket = lot.park(new Car("C-OTHER"));
        clock.advance(Duration.ofHours(5));

        assertEquals(100, lot.unpark(ticket).amount());
    }

    @Test
    void aPassBoughtWhileParkedCountsAtExit() {
        Ticket ticket = lot.park(new Truck("T-1"));
        lot.addMonthlyPass("T-1");
        clock.advance(Duration.ofHours(1));

        assertEquals(0, lot.unpark(ticket).amount());
    }

    @Test
    void aPassDoesNotReserveASpot() {
        lot.addMonthlyPass("C-PASS");
        lot.park(new Car("C-1"));
        lot.park(new Car("C-2"));

        assertThrows(LotFullException.class, () -> lot.park(new Car("C-PASS")));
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
