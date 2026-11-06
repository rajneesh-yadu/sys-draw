package demo;

import java.util.ArrayDeque;
import java.util.Deque;

/** A one-slot buffer with wait/notify: the consumer waits until the producer puts something. */
public class ProducerConsumer {
    static class Buffer {
        private final Deque<Integer> items = new ArrayDeque<>();

        synchronized void put(int item) throws InterruptedException {
            while (!items.isEmpty()) {
                wait();
            }
            items.add(item);
            notifyAll();
        }

        synchronized int take() throws InterruptedException {
            while (items.isEmpty()) {
                wait();
            }
            int item = items.remove();
            notifyAll();
            return item;
        }
    }

    public static void main(String[] args) throws InterruptedException {
        Buffer buffer = new Buffer();
        Thread consumer = new Thread(() -> {
            try {
                for (int i = 0; i < 2; i++) {
                    System.out.println("took " + buffer.take());
                }
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }, "consumer");
        Thread producer = new Thread(() -> {
            try {
                for (int i = 1; i <= 2; i++) {
                    Thread.sleep(50);
                    buffer.put(i);
                }
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }, "producer");
        consumer.start();
        producer.start();
        consumer.join();
        producer.join();
    }
}
