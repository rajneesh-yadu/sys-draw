package initstaticorderfields;

public class Main {
    static int a = next();
    static int b = 10;
    static int c = next();

    static int next() { return b + 1; }

    public static void main(String[] args) {
        System.out.println(a + " " + b + " " + c);
    }
}
