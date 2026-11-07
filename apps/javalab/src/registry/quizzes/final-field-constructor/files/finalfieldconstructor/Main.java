package finalfieldconstructor;

class Account {
    private final String id;
    private int balance;

    Account(String id) { this.id = id; }

    void deposit(int amount) { balance += amount; }

    @Override public String toString() { return id + ":" + balance; }
}

public class Main {
    public static void main(String[] args) {
        Account a = new Account("acc-1");
        a.deposit(50);
        a.deposit(25);
        System.out.println(a);
    }
}
