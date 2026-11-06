package checked;

public class Wallet {
    int balance;

    Wallet(int balance) {
        this.balance = balance;
    }

    void pay(int amount) throws InsufficientFundsException {
        if (amount <= 0) {
            throw new IllegalArgumentException("amount must be positive");
        }
        if (amount > balance) {
            throw new InsufficientFundsException(amount - balance);
        }
        balance -= amount;
    }
}
