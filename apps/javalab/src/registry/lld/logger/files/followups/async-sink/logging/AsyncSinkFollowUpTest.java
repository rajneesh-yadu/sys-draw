package logging;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;

/** Follow-up: a sink that writes on a background thread, so slow sinks don't slow callers. */
class AsyncSinkFollowUpTest {

    @Test
    void writesOnAnotherThreadInOrder() throws Exception {
        List<String> lines = Collections.synchronizedList(new ArrayList<>());
        List<String> threads = Collections.synchronizedList(new ArrayList<>());
        try (AsyncSink async = new AsyncSink(line -> {
            threads.add(Thread.currentThread().getName());
            lines.add(line);
        })) {
            for (int i = 0; i < 500; i++) async.write("line " + i);
            async.flush();

            assertEquals(500, lines.size());
            for (int i = 0; i < 500; i++) assertEquals("line " + i, lines.get(i));
            assertNotEquals(Thread.currentThread().getName(), threads.get(0));
        }
    }

    @Test
    void writeDoesNotWaitForASlowSink() throws Exception {
        CountDownLatch release = new CountDownLatch(1);
        List<String> lines = Collections.synchronizedList(new ArrayList<>());
        try (AsyncSink async = new AsyncSink(line -> {
            try {
                release.await(5, TimeUnit.SECONDS);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            lines.add(line);
        })) {
            long start = System.nanoTime();
            for (int i = 0; i < 10; i++) async.write("x" + i);
            long tookMs = (System.nanoTime() - start) / 1_000_000;

            assertEquals(true, tookMs < 1000, "write blocked for " + tookMs + " ms");
            release.countDown();
            async.flush();
            assertEquals(10, lines.size());
        }
    }

    @Test
    void worksBehindTheFactory() throws Exception {
        LoggerFactory factory = new LoggerFactory(Clock.fixed(Instant.parse("2026-03-04T09:00:00Z"), ZoneOffset.UTC));
        List<String> lines = Collections.synchronizedList(new ArrayList<>());
        try (AsyncSink async = new AsyncSink(lines::add)) {
            factory.addSink(Level.INFO, async);
            factory.getLogger("app").info("one");
            factory.getLogger("app").warn("two");
            async.flush();
        }
        assertEquals(
                List.of("2026-03-04T09:00:00Z INFO app - one", "2026-03-04T09:00:00Z WARN app - two"),
                lines);
    }

    @Test
    void closeWritesEverythingAndThenRefuses() {
        List<String> lines = Collections.synchronizedList(new ArrayList<>());
        AsyncSink async = new AsyncSink(lines::add);
        for (int i = 0; i < 100; i++) async.write("l" + i);

        async.close();

        assertEquals(100, lines.size());
        assertThrows(IllegalStateException.class, () -> async.write("late"));
    }
}
