package checked;

public class Main {
    public static void main(String[] args) throws InsufficientFundsException {
        Wallet wallet = new Wallet(50);
        try {
            wallet.pay(30);
            wallet.pay(40);
        } catch (InsufficientFundsException e) {
            System.out.println("short by " + e.shortBy);
        }
        try {
            wallet.pay(-5);
        } catch (IllegalArgumentException e) {
            System.out.println("bug: " + e.getMessage());
        }
        System.out.println("balance " + wallet.balance);
    }
}
