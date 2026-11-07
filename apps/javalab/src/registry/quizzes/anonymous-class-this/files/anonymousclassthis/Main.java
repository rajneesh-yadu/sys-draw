package anonymousclassthis;

public class Main {
    String name = "outer";

    void run() {
        Runnable anon = new Runnable() {
            String name = "anon";
            public void run() { System.out.println(this.name); }
        };
        Runnable lambda = () -> System.out.println(this.name);
        anon.run();
        lambda.run();
    }

    public static void main(String[] args) {
        new Main().run();
    }
}
