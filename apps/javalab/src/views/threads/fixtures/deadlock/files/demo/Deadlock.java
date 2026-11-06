package demo;

/** Two threads take the same two locks in opposite order: each ends up waiting for the other. */
public class Deadlock {
    static final Object accountA = new Object();
    static final Object accountB = new Object();

    public static void main(String[] args) throws InterruptedException {
        Thread t1 = new Thread(() -> transfer(accountA, accountB), "transfer-A-to-B");
        Thread t2 = new Thread(() -> transfer(accountB, accountA), "transfer-B-to-A");
        t1.start();
        t2.start();
        t1.join();
        System.out.println("never printed");
    }

    static void transfer(Object from, Object to) {
        synchronized (from) {
            pause();
            synchronized (to) {
                System.out.println(Thread.currentThread().getName() + " done");
            }
        }
    }

    static void pause() {
        try {
            Thread.sleep(200);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
