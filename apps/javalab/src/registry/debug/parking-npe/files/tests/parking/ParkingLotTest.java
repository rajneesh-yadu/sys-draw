package parking;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class ParkingLotTest {

    @Test
    void parksAndUnparks() {
        ParkingLot lot = new ParkingLot();
        Ticket t = lot.park("KA-01-1234");
        assertEquals("KA-01-1234", lot.unpark(t.id()));
        assertEquals(0, lot.parkedCars());
    }

    @Test
    void aUsedTicketIsRejectedClearly() {
        ParkingLot lot = new ParkingLot();
        Ticket t = lot.park("KA-01-1234");
        lot.unpark(t.id());
        IllegalArgumentException e =
                assertThrows(IllegalArgumentException.class, () -> lot.unpark(t.id()));
        assertTrue(e.getMessage().contains(t.id()), "the message names the ticket");
    }

    @Test
    void anUnknownTicketIsRejectedClearly() {
        ParkingLot lot = new ParkingLot();
        assertThrows(IllegalArgumentException.class, () -> lot.unpark("T999"));
    }
}
