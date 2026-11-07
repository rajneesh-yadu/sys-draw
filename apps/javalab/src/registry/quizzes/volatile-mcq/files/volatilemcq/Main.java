package volatilemcq;

public class Main {
    private static volatile boolean running = true;

    public static void main(String[] args) throws InterruptedException {
        Thread worker = new Thread(() -> { while (running) { Thread.onSpinWait(); } });
        worker.start();
        running = false;
        worker.join();
        System.out.println("stopped");
    }
}
