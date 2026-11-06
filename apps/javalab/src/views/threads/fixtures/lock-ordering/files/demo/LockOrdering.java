package demo;

/** The deadlock fix: every thread takes the two locks in the same global order. */
public class LockOrdering {
    record Account(int id) {}

    static final Account accountA = new Account(1);
    static final Account accountB = new Account(2);

    public static void main(String[] args) throws InterruptedException {
        Thread t1 = new Thread(() -> transfer(accountA, accountB), "transfer-A-to-B");
        Thread t2 = new Thread(() -> transfer(accountB, accountA), "transfer-B-to-A");
        t1.start();
        t2.start();
        t1.join();
        t2.join();
        System.out.println("both transfers done");
    }

    static void transfer(Account from, Account to) {
        Account first = from.id() < to.id() ? from : to;
        Account second = first == from ? to : from;
        synchronized (first) {
            pause();
            synchronized (second) {
                System.out.println(Thread.currentThread().getName() + " done");
            }
        }
    }

    static void pause() {
        try {
            Thread.sleep(50);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
