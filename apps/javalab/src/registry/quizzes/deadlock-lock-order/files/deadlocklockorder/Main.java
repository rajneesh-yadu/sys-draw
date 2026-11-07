package deadlocklockorder;

class Account {
    final int id;
    int balance = 100;
    Account(int id) { this.id = id; }
}

public class Main {
    static void transfer(Account from, Account to, int amount) {
        synchronized (from) {
            synchronized (to) {
                from.balance -= amount;
                to.balance += amount;
            }
        }
    }

    public static void main(String[] args) {
        Account a = new Account(1), b = new Account(2);
        transfer(a, b, 10);
        System.out.println(a.balance + " " + b.balance);
    }
}
