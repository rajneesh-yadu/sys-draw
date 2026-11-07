package bank;

/** Moves money between accounts, locking both so no one sees a half-done transfer. */
public final class Bank {
    public void transfer(Account from, Account to, long amount) {
        // Always lock the lower id first: every thread takes the locks in the same order.
        Account first = from.id() < to.id() ? from : to;
        Account second = first == from ? to : from;
        synchronized (first) {
            synchronized (second) {
                from.add(-amount);
                to.add(amount);
            }
        }
    }
}
