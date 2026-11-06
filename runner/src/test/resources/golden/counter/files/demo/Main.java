package demo;

public class Main {
    public static void main(String[] args) {
        Counter a = new Counter("clicks");
        Counter b = new Counter("temp");
        b = a;
        for (int k = 0; k < 5; k++) {
            a.increment();
        }
        System.out.println(a.getName() + "=" + a.getCount());
        System.out.println("created " + Counter.created);
    }
}
