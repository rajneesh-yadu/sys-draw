package library;

import java.time.Clock;
import java.util.List;

/**
 * The library. The tests use only this class's public methods (and Loan, Notifier and the two
 * exceptions), so keep these signatures. Everything behind them is your design: add the classes
 * you need (catalog, books, members, loans, policies...).
 *
 * <p>Rules (the clarifying-question defaults):
 *
 * <ul>
 *   <li>Today is {@code LocalDate.now(clock)}. A loan lasts 14 days: due on borrowing day + 14.
 *       Returning after the due day costs 1 per day late, added to the member's fines.
 *   <li>A member holds at most 3 loans, and can't borrow while owing any fine: {@link
 *       LoanLimitException}. Borrowing a book the member already has: {@link
 *       IllegalStateException}. No copy free for this member: {@link NotAvailableException}.
 *   <li>Unknown member, book or loan id, a loan returned twice, a duplicate member, or paying
 *       more than is owed (or nothing): {@link IllegalArgumentException}.
 *   <li>A member may reserve a book only when no copy is free for them and they don't have it
 *       already (else {@link IllegalStateException}), once per book. Reservations are first come,
 *       first served.
 *   <li>A returned copy with members waiting is held for the first of them, who is told through
 *       the Notifier. A held copy doesn't count as available, and only that member can borrow it.
 *   <li>Members borrow and return at the same time from many desks: never more loans than copies.
 * </ul>
 */
public class Library {

    public Library(Clock clock, Notifier notifier) {
        throw new UnsupportedOperationException("TODO: an empty library");
    }

    /** Add copies of a book (adding an ISBN again adds more copies). */
    public void addBook(String isbn, String title, int copies) {
        throw new UnsupportedOperationException("TODO: add book");
    }

    public void addMember(String memberId, String name) {
        throw new UnsupportedOperationException("TODO: add member");
    }

    public Loan borrow(String memberId, String isbn) {
        throw new UnsupportedOperationException("TODO: borrow");
    }

    /** Return the copy; the result is the fine charged for this loan (0 when on time). */
    public int returnBook(String loanId) {
        throw new UnsupportedOperationException("TODO: return");
    }

    /** Copies that are neither lent nor held for a reservation. */
    public int available(String isbn) {
        throw new UnsupportedOperationException("TODO: available");
    }

    /** The member's current loans, in the order they were borrowed. */
    public List<Loan> loansOf(String memberId) {
        throw new UnsupportedOperationException("TODO: loans of a member");
    }

    /** Current loans past their due day, earliest due first (then in borrowing order). */
    public List<Loan> overdue() {
        throw new UnsupportedOperationException("TODO: overdue loans");
    }

    public void reserve(String memberId, String isbn) {
        throw new UnsupportedOperationException("TODO: reserve");
    }

    public int finesOwed(String memberId) {
        throw new UnsupportedOperationException("TODO: fines owed");
    }

    public void payFine(String memberId, int amount) {
        throw new UnsupportedOperationException("TODO: pay a fine");
    }
}
