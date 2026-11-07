package stackoverflowcatch;

public class Main {
    static int calls = 0;

    static void forever() {
        calls++;
        forever();
    }

    public static void main(String[] args) {
        try {
            forever();
        } catch (StackOverflowError e) {
            System.out.println("overflow after many calls: " + (calls > 1000));
        }
    }
}
