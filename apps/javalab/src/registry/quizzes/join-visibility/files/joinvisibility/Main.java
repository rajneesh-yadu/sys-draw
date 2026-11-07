package joinvisibility;

public class Main {
    static int total = 0;

    public static void main(String[] args) throws InterruptedException {
        Thread a = new Thread(() -> { for (int i = 0; i < 1000; i++) total++; });
        a.start();
        a.join();
        Thread b = new Thread(() -> { for (int i = 0; i < 1000; i++) total++; });
        b.start();
        b.join();
        System.out.println(total);
    }
}
