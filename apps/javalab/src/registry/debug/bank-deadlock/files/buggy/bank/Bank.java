package bank;

/** Moves money between accounts, locking both so no one sees a half-done transfer. */
public final class Bank {
    public void transfer(Account from, Account to, long amount) {
        synchronized (from) {
            synchronized (to) {
                from.add(-amount);
                to.add(amount);
            }
        }
    }
}
