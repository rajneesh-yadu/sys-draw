package finallyorderwithcatch;

public class Main {
    static void step(String s) { System.out.println(s); }

    public static void main(String[] args) {
        try {
            step("try");
            Integer.parseInt("x1");
            step("parsed");
        } catch (NumberFormatException e) {
            step("catch");
        } finally {
            step("finally");
        }
        step("after");
    }
}
