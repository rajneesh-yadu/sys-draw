package fees;

public class Main {
    public static void main(String[] args) {
        Checkout checkout = new Checkout(new HourlyFee(40));
        System.out.println(checkout.total(3));
        checkout.use(new FlatFee(100));
        System.out.println(checkout.total(3));
    }
}
