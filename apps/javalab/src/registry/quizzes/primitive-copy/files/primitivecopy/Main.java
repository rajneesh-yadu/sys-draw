package primitivecopy;

class Counter { int n; }

public class Main {
    public static void main(String[] args) {
        int a = 5;
        int b = a;
        b++;
        Counter c1 = new Counter();
        Counter c2 = c1;
        c2.n++;
        System.out.println(a + " " + b + " " + c1.n);
    }
}
