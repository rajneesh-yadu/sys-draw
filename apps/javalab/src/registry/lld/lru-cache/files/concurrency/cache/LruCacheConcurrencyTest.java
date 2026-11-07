package cache;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;

/** Eight threads hammer one cache with gets, puts and removes. */
class LruCacheConcurrencyTest {

    private static final int THREADS = 8;

    @Test
    void mixedTrafficKeepsTheCacheConsistent() throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(THREADS);
        try {
            for (int round = 0; round < 10; round++) {
                LruCache<Integer, Integer> cache = new LruCache<>(50);
                AtomicLong gets = new AtomicLong();
                CountDownLatch start = new CountDownLatch(1);
                List<Future<?>> done = new ArrayList<>();
                for (int t = 0; t < THREADS; t++) {
                    final long seed = round * 100L + t;
                    done.add(pool.submit(() -> {
                        Random random = new Random(seed);
                        start.await();
                        for (int i = 0; i < 20_000; i++) {
                            int key = random.nextInt(200);
                            int op = random.nextInt(10);
                            if (op < 5) {
                                cache.get(key).ifPresent(v -> assertEquals(key, v % 1000));
                                gets.incrementAndGet();
                            } else if (op < 9) {
                                cache.put(key, random.nextInt(1000) * 1000 + key);
                            } else {
                                cache.remove(key);
                            }
                        }
                        return null;
                    }));
                }
                start.countDown();
                for (Future<?> f : done) f.get(20, TimeUnit.SECONDS);

                List<Integer> keys = cache.keysMostRecentFirst();
                assertTrue(cache.size() <= 50, "round " + round + ": size " + cache.size());
                assertEquals(cache.size(), keys.size(), "round " + round + ": size vs keys");
                assertEquals(keys.size(), new HashSet<>(keys).size(), "round " + round + ": duplicate keys");
                CacheStats stats = cache.stats();
                assertEquals(gets.get(), stats.hits() + stats.misses(), "round " + round + ": hits + misses");
                for (Integer k : keys) assertTrue(cache.get(k).isPresent(), "round " + round + ": key " + k);
            }
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    void parallelPutsOfDistinctKeysAreAllKept() throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(THREADS);
        try {
            for (int round = 0; round < 10; round++) {
                LruCache<Integer, Integer> cache = new LruCache<>(100_000);
                CountDownLatch start = new CountDownLatch(1);
                List<Future<?>> done = new ArrayList<>();
                for (int t = 0; t < THREADS; t++) {
                    final int thread = t;
                    done.add(pool.submit(() -> {
                        start.await();
                        for (int i = thread; i < 40_000; i += THREADS) cache.put(i, i);
                        return null;
                    }));
                }
                start.countDown();
                for (Future<?> f : done) f.get(20, TimeUnit.SECONDS);

                assertEquals(40_000, cache.size(), "round " + round);
                assertEquals(40_000, cache.keysMostRecentFirst().size(), "round " + round);
                assertEquals(0, cache.stats().evictions(), "round " + round);
            }
        } finally {
            pool.shutdownNow();
        }
    }
}
