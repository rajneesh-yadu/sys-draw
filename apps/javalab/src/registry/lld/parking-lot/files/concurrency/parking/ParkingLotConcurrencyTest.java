package parking;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Queue;
import java.util.Set;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.ArrayList;
import org.junit.jupiter.api.Test;

/** Eight gates park 100 cars at the same time, many rounds in a row. */
class ParkingLotConcurrencyTest {

    private static final int THREADS = 8;
    private static final int CARS = 100;
    private static final int ROUNDS = 40;

    @Test
    void twoCarsNeverGetTheSameSpot() throws Exception {
        Clock clock = Clock.fixed(Instant.parse("2026-03-04T09:00:00Z"), ZoneOffset.UTC);
        ExecutorService gates = Executors.newFixedThreadPool(THREADS);
        try {
            for (int round = 0; round < ROUNDS; round++) {
                ParkingLot lot = new ParkingLot(4, Map.of(SpotSize.SMALL, 0, SpotSize.MEDIUM, 25, SpotSize.LARGE, 0), clock);
                Queue<Ticket> tickets = new ConcurrentLinkedQueue<>();
                CountDownLatch start = new CountDownLatch(1);
                List<Future<?>> done = new ArrayList<>();
                for (int g = 0; g < THREADS; g++) {
                    final int gate = g;
                    done.add(gates.submit(() -> {
                        start.await();
                        for (int c = gate; c < CARS; c += THREADS) {
                            tickets.add(lot.park(new Car("R" + "-" + c)));
                        }
                        return null;
                    }));
                }
                start.countDown();
                for (Future<?> f : done) f.get(5, TimeUnit.SECONDS);

                Set<String> spots = new HashSet<>();
                for (Ticket t : tickets) spots.add(t.spotId());
                assertEquals(CARS, tickets.size(), "round " + round + ": every car got a ticket");
                assertEquals(CARS, spots.size(), "round " + round + ": two cars got the same spot");
                assertEquals(0, lot.freeSpots(SpotSize.MEDIUM), "round " + round + ": free-spot count");
                assertThrows(LotFullException.class, () -> lot.park(new Car("ONE-TOO-MANY")));
            }
        } finally {
            gates.shutdownNow();
        }
    }

    @Test
    void parkingAndLeavingAtTheSameTimeKeepsTheCountRight() throws Exception {
        Clock clock = Clock.fixed(Instant.parse("2026-03-04T09:00:00Z"), ZoneOffset.UTC);
        ExecutorService gates = Executors.newFixedThreadPool(THREADS);
        try {
            for (int round = 0; round < ROUNDS; round++) {
                ParkingLot lot = new ParkingLot(2, Map.of(SpotSize.SMALL, 0, SpotSize.MEDIUM, 50, SpotSize.LARGE, 0), clock);
                CountDownLatch start = new CountDownLatch(1);
                List<Future<?>> done = new ArrayList<>();
                for (int g = 0; g < THREADS; g++) {
                    final int gate = g;
                    done.add(gates.submit(() -> {
                        start.await();
                        for (int c = 0; c < 20; c++) {
                            Ticket t = lot.park(new Car("G" + gate + "-" + c));
                            lot.unpark(t);
                        }
                        return null;
                    }));
                }
                start.countDown();
                for (Future<?> f : done) f.get(5, TimeUnit.SECONDS);
                assertEquals(100, lot.freeSpots(SpotSize.MEDIUM), "round " + round);
                assertTrue(lot.freeSpots(0, SpotSize.MEDIUM) == 50);
            }
        } finally {
            gates.shutdownNow();
        }
    }
}
