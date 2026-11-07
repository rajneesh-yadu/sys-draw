package threadstartvsrun;

public class Main {
    public static void main(String[] args) throws InterruptedException {
        Thread t = new Thread(() -> System.out.println("in " + Thread.currentThread().getName()), "worker");
        t.run();
        t.start();
        t.join();
    }
}
