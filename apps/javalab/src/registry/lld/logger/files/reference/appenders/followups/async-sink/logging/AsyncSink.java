package logging;

import java.util.concurrent.BlockingQueue;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.LinkedBlockingQueue;

/**
 * A Decorator around any sink: write() only queues the line; one background thread writes the
 * queue to the target in order. flush() waits until everything queued so far is written.
 */
public class AsyncSink implements Sink, AutoCloseable {
    private static final Object STOP = new Object();

    private final Sink target;
    private final BlockingQueue<Object> queue = new LinkedBlockingQueue<>();
    private final Thread worker;
    private volatile boolean closed;

    public AsyncSink(Sink target) {
        this.target = target;
        this.worker = new Thread(this::drain, "async-sink");
        worker.setDaemon(true);
        worker.start();
    }

    @Override
    public void write(String line) {
        if (closed) throw new IllegalStateException("AsyncSink is closed");
        queue.add(line);
    }

    /** Block until every line written before this call has reached the target. */
    public void flush() {
        CountDownLatch done = new CountDownLatch(1);
        queue.add(done);
        try {
            done.await();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    @Override
    public void close() {
        if (closed) return;
        closed = true;
        flush();
        queue.add(STOP);
    }

    private void drain() {
        try {
            while (true) {
                Object item = queue.take();
                if (item == STOP) return;
                if (item instanceof CountDownLatch latch) {
                    latch.countDown();
                } else {
                    target.write((String) item);
                }
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
