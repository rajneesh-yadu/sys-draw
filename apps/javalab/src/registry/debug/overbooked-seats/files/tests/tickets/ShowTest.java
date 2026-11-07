package tickets;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.HashSet;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;

class ShowTest {

    @Test
    void sellsUpToCapacity() {
        Show show = new Show(2);
        assertEquals(1, show.tryBook());
        assertEquals(2, show.tryBook());
        assertEquals(-1, show.tryBook());
    }

    @Test
    void neverOversellsUnderLoad() throws InterruptedException {
        for (int round = 0; round < 30; round++) {
            Show show = new Show(50);
            ExecutorService pool = Executors.newFixedThreadPool(8);
            CountDownLatch start = new CountDownLatch(1);
            for (int i = 0; i < 200; i++) {
                pool.submit(() -> {
                    start.await();
                    return show.tryBook();
                });
            }
            start.countDown();
            pool.shutdown();
            pool.awaitTermination(10, TimeUnit.SECONDS);
            assertEquals(50, show.sold(), "round " + round + ": sold count");
            assertEquals(50, new HashSet<>(show.seats()).size(), "round " + round + ": distinct seats");
        }
    }
}
