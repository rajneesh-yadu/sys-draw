package passbyvalueswap;

public class Main {
    static void swap(String a, String b) {
        String t = a;
        a = b;
        b = t;
    }

    public static void main(String[] args) {
        String x = "left", y = "right";
        swap(x, y);
        System.out.println(x + " " + y);
    }
}
