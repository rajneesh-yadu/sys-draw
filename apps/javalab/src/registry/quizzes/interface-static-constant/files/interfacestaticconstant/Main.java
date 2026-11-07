package interfacestaticconstant;

interface Taxes {
    double RATE = 0.2;
    double rateFor(String country);
}

public class Main implements Taxes {
    public double rateFor(String country) { return RATE; }

    public static void main(String[] args) {
        System.out.println(new Main().rateFor("FR"));
    }
}
