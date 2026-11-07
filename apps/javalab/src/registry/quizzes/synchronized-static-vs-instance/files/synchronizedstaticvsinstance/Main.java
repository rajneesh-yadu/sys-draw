package synchronizedstaticvsinstance;

class Stats {
    static synchronized void resetAll() {}
    synchronized void record() {}
}

public class Main {
    public static void main(String[] args) {
        Stats.resetAll();
        new Stats().record();
        System.out.println("ok");
    }
}
