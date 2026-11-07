package payments;

public class Main {
    public static void main(String[] args) {
        Checkout checkout = new Checkout(new LegacyPayAdapter(new LegacyPayClient()));
        System.out.println(checkout.pay("1001", 49900));
        System.out.println(checkout.pay("1002", 0));
    }
}
