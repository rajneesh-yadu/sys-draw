package overloadwideningboxing;

public class Main {
    static String f(long x) { return "long"; }
    static String f(Integer x) { return "Integer"; }
    static String f(Object x) { return "Object"; }
    static String f(int... xs) { return "varargs"; }

    public static void main(String[] args) {
        int n = 5;
        System.out.println(f(n));
        System.out.println(f(Integer.valueOf(n)));
        System.out.println(f("s"));
    }
}
