package library;

import java.time.Clock;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;

/**
 * The front desk (Facade): each use case is a few calls on the catalog, the members and the loan
 * ledger. One lock (synchronized) makes each use case atomic, so two desks never lend the same
 * copy.
 */
public class Library {
    private final Clock clock;
    private final Notifier notifier;
    private final Catalog catalog = new Catalog();
    private final Members members = new Members();
    private final LoanLedger loans = new LoanLedger();

    public Library(Clock clock, Notifier notifier) {
        this.clock = clock;
        this.notifier = notifier;
    }

    public synchronized void addBook(String isbn, String title, int copies) {
        catalog.add(isbn, title, copies);
    }

    public synchronized void addMember(String memberId, String name) {
        members.addStandard(memberId, name);
    }

    public synchronized void addPremiumMember(String memberId, String name) {
        members.addPremium(memberId, name);
    }

    public synchronized Loan borrow(String memberId, String isbn) {
        Member member = members.get(memberId);
        Book book = catalog.get(isbn);
        if (loans.has(memberId, isbn)) throw new IllegalStateException(memberId + " already has " + isbn);
        member.checkMayBorrow(loans.of(memberId).size());
        book.lendTo(memberId);
        return loans.open(memberId, isbn, today(), member.policy().loanDays());
    }

    public synchronized int returnBook(String loanId) {
        Loan loan = loans.close(loanId);
        int fine = members.get(loan.memberId()).chargeLate(ChronoUnit.DAYS.between(loan.dueOn(), today()));
        catalog.get(loan.isbn()).giveBack().ifPresent(next -> notifier.bookReady(next, loan.isbn()));
        return fine;
    }

    /** One more loan period, once per loan, not when overdue or when someone waits for it. */
    public synchronized Loan renew(String loanId) {
        Loan loan = loans.get(loanId);
        if (loan.dueOn().isBefore(today())) throw new IllegalStateException("Overdue: return it");
        if (catalog.get(loan.isbn()).hasWaiting()) {
            throw new IllegalStateException("Reserved by another member");
        }
        return loans.renew(loanId, members.get(loan.memberId()).policy().loanDays());
    }

    public synchronized int available(String isbn) {
        return catalog.get(isbn).available();
    }

    public synchronized List<Loan> loansOf(String memberId) {
        return loans.of(memberId);
    }

    public synchronized List<Loan> overdue() {
        return loans.overdue(today());
    }

    public synchronized void reserve(String memberId, String isbn) {
        members.get(memberId);
        if (loans.has(memberId, isbn)) throw new IllegalStateException(memberId + " already has " + isbn);
        catalog.get(isbn).reserve(memberId);
    }

    public synchronized int finesOwed(String memberId) {
        return members.get(memberId).fines();
    }

    public synchronized void payFine(String memberId, int amount) {
        members.get(memberId).pay(amount);
    }

    private LocalDate today() {
        return LocalDate.now(clock);
    }
}
