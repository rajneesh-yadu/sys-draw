package demo;

/** Two threads each add 1 to a shared counter twice; without a lock some updates are lost. */
public class LostUpdate {
    static int count = 0;

    public static void main(String[] args) throws InterruptedException {
        Thread a = new Thread(LostUpdate::work, "worker-a");
        Thread b = new Thread(LostUpdate::work, "worker-b");
        a.start();
        b.start();
        a.join();
        b.join();
        System.out.println("count = " + count + " (expected 4)");
    }

    static void work() {
        for (int i = 0; i < 2; i++) {
            increment();
        }
    }

    // count++ is really three steps: read, add, write. Here they are on separate lines.
    static void increment() {
        int seen = count;
        pause();
        count = seen + 1;
    }

    static void pause() {
        try {
            Thread.sleep(20);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
