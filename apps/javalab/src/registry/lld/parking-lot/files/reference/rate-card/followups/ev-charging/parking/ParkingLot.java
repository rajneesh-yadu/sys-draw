package parking;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * Coarse-grained locking: park and unpark are synchronized on the lot, so finding a spot and
 * taking it is one atomic step. Simple and obviously correct; gates queue behind each other.
 */
public class ParkingLot {
    private final List<Floor> floors = new ArrayList<>();
    private final FeeStrategy fees;
    private final MonthlyPasses passes = new MonthlyPasses();
    private final Clock clock;
    private final Map<String, ParkingSpot> spotByTicket = new HashMap<>();
    private final Set<String> parkedPlates = new HashSet<>();
    private final List<SpotListener> listeners = new ArrayList<>();
    private long nextTicket = 1;

    /** Extra per started hour for a stay in a charging spot. */
    static final long CHARGING_PER_HOUR = 15;

    public ParkingLot(int floors, Map<SpotSize, Integer> spotsPerFloor, Clock clock) {
        this(floors, spotsPerFloor, clock, new HourlyFee(new RateCard()));
    }

    public ParkingLot(int floors, Map<SpotSize, Integer> spotsPerFloor, Clock clock, FeeStrategy fees) {
        for (int f = 0; f < floors; f++) this.floors.add(new Floor(f, spotsPerFloor));
        this.clock = clock;
        this.fees = new PassAwareFee(fees, passes);
    }

    public void addMonthlyPass(String plate) {
        passes.add(plate);
    }

    public synchronized void addListener(SpotListener listener) {
        listeners.add(listener);
    }

    public synchronized void addChargingSpots(int floor, int count) {
        floors.get(floor).addChargingSpots(count);
    }

    public synchronized int freeChargingSpots() {
        return floors.stream().mapToInt(Floor::freeChargingSpots).sum();
    }

    public synchronized Ticket park(Vehicle vehicle) {
        if (parkedPlates.contains(vehicle.plate())) {
            throw new IllegalStateException(vehicle + " is already parked");
        }
        ParkingSpot spot = findSpot(vehicle)
                .orElseThrow(() -> new LotFullException("No free spot for " + vehicle));
        spot.occupy(vehicle);
        parkedPlates.add(vehicle.plate());
        Ticket ticket = new Ticket("T" + nextTicket++, vehicle, spot.floor(), spot.id(), spot.size(), clock.instant());
        spotByTicket.put(ticket.id(), spot);
        notifyListeners(spot);
        return ticket;
    }

    public synchronized Receipt unpark(Ticket ticket) {
        ParkingSpot spot = spotByTicket.remove(ticket.id());
        if (spot == null) throw new IllegalArgumentException("Unknown or used ticket " + ticket.id());
        spot.free();
        parkedPlates.remove(ticket.vehicle().plate());
        notifyListeners(spot);
        Instant exit = clock.instant();
        Duration parked = Duration.between(ticket.entryTime(), exit);
        long amount = fees.fee(ticket.vehicle(), parked);
        if (spot.isCharging()) amount += CHARGING_PER_HOUR * FeeStrategy.startedHours(parked);
        return new Receipt(ticket, exit, amount);
    }

    public synchronized int freeSpots(SpotSize size) {
        return floors.stream().mapToInt(f -> f.freeSpots(size)).sum();
    }

    public synchronized int freeSpots(int floor, SpotSize size) {
        return floors.get(floor).freeSpots(size);
    }

    /** Own size first on every floor, then the next bigger size. */
    private Optional<ParkingSpot> findSpot(Vehicle vehicle) {
        if (vehicle instanceof Chargeable) {
            for (Floor floor : floors) {
                Optional<ParkingSpot> spot = floor.freeChargingSpot();
                if (spot.isPresent()) return spot;
            }
        }
        for (SpotSize size : SpotSize.values()) {
            if (size.compareTo(vehicle.size()) < 0) continue;
            for (Floor floor : floors) {
                Optional<ParkingSpot> spot = floor.freeSpot(size);
                if (spot.isPresent()) return spot;
            }
        }
        return Optional.empty();
    }

    private void notifyListeners(ParkingSpot spot) {
        int free = floors.get(spot.floor()).freeSpots(spot.size());
        for (SpotListener l : listeners) l.freeSpotsChanged(spot.floor(), spot.size(), free);
    }
}
