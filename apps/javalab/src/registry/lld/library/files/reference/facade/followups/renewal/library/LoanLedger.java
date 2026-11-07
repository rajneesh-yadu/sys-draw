package library;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Current loans in borrowing order, and the ids for new ones. */
class LoanLedger {
    private final Map<String, Loan> active = new LinkedHashMap<>();
    private final Set<String> renewed = new HashSet<>();
    private long nextId = 1;

    Loan open(String memberId, String isbn, LocalDate today, int days) {
        Loan loan = new Loan("L" + nextId++, memberId, isbn, today, today.plusDays(days));
        active.put(loan.id(), loan);
        return loan;
    }

    Loan get(String loanId) {
        Loan loan = active.get(loanId);
        if (loan == null) throw new IllegalArgumentException("No open loan " + loanId);
        return loan;
    }

    /** Push the due day back by {@code days}; a loan is renewed at most once. */
    Loan renew(String loanId, int days) {
        Loan loan = get(loanId);
        if (!renewed.add(loanId)) throw new IllegalStateException("Already renewed once");
        Loan longer = new Loan(loan.id(), loan.memberId(), loan.isbn(), loan.borrowedOn(), loan.dueOn().plusDays(days));
        active.put(loanId, longer);
        return longer;
    }

    Loan close(String loanId) {
        Loan loan = active.remove(loanId);
        if (loan == null) throw new IllegalArgumentException("No open loan " + loanId);
        return loan;
    }

    List<Loan> of(String memberId) {
        return active.values().stream().filter(l -> l.memberId().equals(memberId)).toList();
    }

    boolean has(String memberId, String isbn) {
        return active.values().stream()
                .anyMatch(l -> l.memberId().equals(memberId) && l.isbn().equals(isbn));
    }

    /** Stable sort keeps borrowing order for loans due the same day. */
    List<Loan> overdue(LocalDate today) {
        return active.values().stream()
                .filter(l -> l.dueOn().isBefore(today))
                .sorted(Comparator.comparing(Loan::dueOn))
                .toList();
    }
}
