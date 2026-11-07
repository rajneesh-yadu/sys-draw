package library;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;

/** Many desks lend the same few copies at once. */
class LibraryConcurrencyTest {

    private static final int THREADS = 8;
    private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-03-02T10:00:00Z"), ZoneOffset.UTC);

    @Test
    void neverMoreLoansThanCopies() throws Exception {
        ExecutorService desks = Executors.newFixedThreadPool(THREADS);
        try {
            for (int round = 0; round < 30; round++) {
                Library library = new Library(CLOCK, (m, i) -> {});
                library.addBook("hot", "Bestseller", 10);
                for (int m = 0; m < 80; m++) library.addMember("m" + m, "Member " + m);
                AtomicInteger lent = new AtomicInteger();
                CountDownLatch start = new CountDownLatch(1);
                List<Future<?>> done = new ArrayList<>();
                for (int d = 0; d < THREADS; d++) {
                    final int desk = d;
                    done.add(desks.submit(() -> {
                        start.await();
                        for (int m = desk; m < 80; m += THREADS) {
                            try {
                                library.borrow("m" + m, "hot");
                                lent.incrementAndGet();
                            } catch (NotAvailableException e) {
                                // expected once the copies are gone
                            }
                        }
                        return null;
                    }));
                }
                start.countDown();
                for (Future<?> f : done) f.get(10, TimeUnit.SECONDS);

                assertEquals(10, lent.get(), "round " + round + ": loans made");
                assertEquals(0, library.available("hot"), "round " + round + ": available");
            }
        } finally {
            desks.shutdownNow();
        }
    }

    @Test
    void borrowingAndReturningAtOnceKeepsTheCountRight() throws Exception {
        ExecutorService desks = Executors.newFixedThreadPool(THREADS);
        try {
            for (int round = 0; round < 20; round++) {
                Library library = new Library(CLOCK, (m, i) -> {});
                library.addBook("hot", "Bestseller", 4);
                for (int m = 0; m < THREADS; m++) library.addMember("m" + m, "Member " + m);
                AtomicInteger inHand = new AtomicInteger();
                CountDownLatch start = new CountDownLatch(1);
                List<Future<?>> done = new ArrayList<>();
                for (int d = 0; d < THREADS; d++) {
                    final String member = "m" + d;
                    done.add(desks.submit(() -> {
                        start.await();
                        for (int i = 0; i < 300; i++) {
                            try {
                                Loan loan = library.borrow(member, "hot");
                                if (inHand.incrementAndGet() > 4) throw new AssertionError("more than 4 copies out");
                                inHand.decrementAndGet();
                                library.returnBook(loan.id());
                            } catch (NotAvailableException e) {
                                Thread.yield();
                            }
                        }
                        return null;
                    }));
                }
                start.countDown();
                for (Future<?> f : done) f.get(10, TimeUnit.SECONDS);

                assertEquals(4, library.available("hot"), "round " + round);
            }
        } finally {
            desks.shutdownNow();
        }
    }
}
