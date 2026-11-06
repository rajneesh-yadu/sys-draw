package demo;

public class Factorial {
    static int calls;

    static long factorial(int n) {
        calls++;
        if (n <= 1) {
            return 1;
        }
        return n * factorial(n - 1);
    }

    static int parse(String text) {
        try {
            return Integer.parseInt(text);
        } catch (NumberFormatException e) {
            return -1;
        } finally {
            calls++;
        }
    }

    public static void main(String[] args) {
        long f = factorial(4);
        int ok = parse("12");
        int bad = parse("x");
        System.out.println(f + " " + ok + " " + bad + " " + calls);
    }
}
