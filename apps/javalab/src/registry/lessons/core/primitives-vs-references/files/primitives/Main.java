package primitives;

public class Main {
    public static void main(String[] args) {
        int a = 10;
        int b = a;
        b = 20;

        Account x = new Account(100);
        Account y = x;
        y.balance = 50;

        System.out.println(a + " " + b);
        System.out.println(x.balance + " " + y.balance);
    }
}
