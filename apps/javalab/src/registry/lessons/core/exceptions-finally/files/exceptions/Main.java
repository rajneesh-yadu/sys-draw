package exceptions;

public class Main {
    static int parse(String text) {
        try {
            int n = Integer.parseInt(text);
            return n;
        } catch (NumberFormatException e) {
            System.out.println("bad: " + text);
            return -1;
        } finally {
            System.out.println("finally " + text);
        }
    }

    public static void main(String[] args) {
        System.out.println(parse("42"));
        System.out.println(parse("x"));
    }
}
