package logging;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;

/** Eight threads log at once into sinks that are not thread-safe. */
class LoggerConcurrencyTest {

    private static final int THREADS = 8;
    private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-03-04T09:00:00Z"), ZoneOffset.UTC);

    @Test
    void noLineIsLostAndEachThreadKeepsItsOrder() throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(THREADS);
        try {
            for (int round = 0; round < 5; round++) {
                LoggerFactory factory = new LoggerFactory(CLOCK);
                GuardedSink plainSink = new GuardedSink();
                GuardedSink jsonSink = new GuardedSink();
                List<String> plain = plainSink.lines;
                List<String> json = jsonSink.lines;
                factory.addSink(Level.INFO, plainSink);
                factory.addSink(Level.INFO, jsonSink, new JsonFormatter());
                CountDownLatch start = new CountDownLatch(1);
                List<Future<?>> done = new ArrayList<>();
                for (int t = 0; t < THREADS; t++) {
                    final int thread = t;
                    done.add(pool.submit(() -> {
                        start.await();
                        Logger log = factory.getLogger("worker." + thread);
                        for (int i = 0; i < 2000; i++) log.info("t{} #{}", thread, i);
                        return null;
                    }));
                }
                start.countDown();
                for (Future<?> f : done) f.get(10, TimeUnit.SECONDS);

                assertEquals(0, plainSink.overlaps.get(), "round " + round + ": two threads inside one sink");
                assertEquals(0, jsonSink.overlaps.get(), "round " + round + ": two threads inside one sink");
                assertEquals(THREADS * 2000, plain.size(), "round " + round + ": plain lines");
                assertEquals(THREADS * 2000, json.size(), "round " + round + ": JSON lines");
                Map<String, Integer> next = new HashMap<>();
                for (String line : plain) {
                    String[] msg = line.substring(line.indexOf(" - ") + 3).split(" #");
                    int expected = next.getOrDefault(msg[0], 0);
                    assertEquals(expected, Integer.parseInt(msg[1]), "round " + round + ": order of " + msg[0]);
                    next.put(msg[0], expected + 1);
                }
            }
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    void threadsAskingForTheSameNameGetOneLogger() throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(THREADS);
        try {
            for (int round = 0; round < 20; round++) {
                LoggerFactory factory = new LoggerFactory(CLOCK);
                CountDownLatch start = new CountDownLatch(1);
                List<Future<List<Logger>>> got = new ArrayList<>();
                for (int t = 0; t < THREADS; t++) {
                    got.add(pool.submit(() -> {
                        start.await();
                        List<Logger> mine = new ArrayList<>();
                        for (int n = 0; n < 200; n++) mine.add(factory.getLogger("svc." + n));
                        return mine;
                    }));
                }
                start.countDown();
                List<Logger> first = got.get(0).get(10, TimeUnit.SECONDS);
                for (Future<List<Logger>> f : got) {
                    List<Logger> other = f.get(10, TimeUnit.SECONDS);
                    for (int n = 0; n < 200; n++) {
                        assertSame(first.get(n), other.get(n), "round " + round + ": svc." + n);
                    }
                }
            }
        } finally {
            pool.shutdownNow();
        }
    }

    /**
     * A sink that is not thread-safe (a plain ArrayList) and notices when a second thread enters
     * while one is still writing: it yields half-way through to make that likely.
     */
    static final class GuardedSink implements Sink {
        final List<String> lines = new ArrayList<>();
        final AtomicInteger overlaps = new AtomicInteger();
        private final AtomicInteger inside = new AtomicInteger();

        @Override
        public void write(String line) {
            if (inside.incrementAndGet() > 1) overlaps.incrementAndGet();
            if ((lines.size() & 63) == 0) Thread.yield();
            lines.add(line);
            inside.decrementAndGet();
        }
    }
}
