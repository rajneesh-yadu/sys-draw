package parking;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

/**
 * No lot-wide lock: each spot is claimed with a compare-and-set and the lot's own state lives in
 * concurrent maps, so gates only contend when they want the very same spot.
 */
public class ParkingLot {
    private final List<Floor> floors = new ArrayList<>();
    private final Clock clock;
    private final FeeStrategy fees;
    private final PassHolderFree passes;
    private final SpotFinder finder;
    private final Map<String, ParkingSpot> spotByTicket = new ConcurrentHashMap<>();
    private final Map<String, String> ticketByPlate = new ConcurrentHashMap<>();
    private final AtomicLong nextTicket = new AtomicLong(1);

    public ParkingLot(int floors, Map<SpotSize, Integer> spotsPerFloor, Clock clock) {
        this(floors, spotsPerFloor, clock, new HourlyFee(), new NearestFirstFinder());
    }

    public ParkingLot(
            int floors, Map<SpotSize, Integer> spotsPerFloor, Clock clock, FeeStrategy fees, SpotFinder finder) {
        for (int f = 0; f < floors; f++) this.floors.add(new Floor(f, spotsPerFloor));
        this.clock = clock;
        this.passes = new PassHolderFree(fees);
        this.fees = passes;
        this.finder = finder;
    }

    public void addChargingSpots(int floor, int count) {
        floors.get(floor).addChargingSpots(count);
    }

    public int freeChargingSpots() {
        int free = 0;
        for (Floor f : floors) free += f.freeChargingSpots();
        return free;
    }

    public void addMonthlyPass(String plate) {
        passes.addPass(plate);
    }

    public Ticket park(Vehicle vehicle) {
        String id = "T" + nextTicket.getAndIncrement();
        if (ticketByPlate.putIfAbsent(vehicle.plate(), id) != null) {
            throw new IllegalStateException(vehicle + " is already parked");
        }
        ParkingSpot spot = finder.claim(floors, vehicle).orElse(null);
        if (spot == null) {
            ticketByPlate.remove(vehicle.plate(), id);
            throw new LotFullException("No free spot for " + vehicle);
        }
        spotByTicket.put(id, spot);
        return new Ticket(id, vehicle, spot.floor(), spot.id(), spot.size(), clock.instant());
    }

    public Receipt unpark(Ticket ticket) {
        ParkingSpot spot = spotByTicket.remove(ticket.id());
        if (spot == null) throw new IllegalArgumentException("Unknown or used ticket " + ticket.id());
        ticketByPlate.remove(ticket.vehicle().plate(), ticket.id());
        spot.release();
        Instant exit = clock.instant();
        Duration parked = Duration.between(ticket.entryTime(), exit);
        long amount = fees.fee(ticket.vehicle(), parked);
        if (spot.isCharging() && ticket.vehicle() instanceof Chargeable ev) {
            amount += ev.chargingRate() * FeeStrategy.startedHours(parked);
        }
        return new Receipt(ticket, exit, amount);
    }

    public int freeSpots(SpotSize size) {
        int free = 0;
        for (Floor f : floors) free += f.freeSpots(size);
        return free;
    }

    public int freeSpots(int floor, SpotSize size) {
        return floors.get(floor).freeSpots(size);
    }
}
