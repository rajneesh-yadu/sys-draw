package library;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class LibraryHiddenTest {

    private static final String EJ = "978-0134685991";
    private static final String CC = "978-0132350884";
    private MovableClock clock;
    private final List<String> notified = new ArrayList<>();
    private Library library;

    @BeforeEach
    void setUp() {
        clock = new MovableClock(Instant.parse("2026-03-02T10:00:00Z"));
        library = new Library(clock, (member, isbn) -> notified.add(member + ":" + isbn));
        library.addBook(EJ, "Effective Java", 1);
        library.addBook(CC, "Clean Code", 2);
        library.addMember("m1", "Asha");
        library.addMember("m2", "Ravi");
        library.addMember("m3", "Meera");
    }

    @Test
    void unknownIdsAreRefused() {
        assertThrows(IllegalArgumentException.class, () -> library.borrow("nobody", EJ));
        assertThrows(IllegalArgumentException.class, () -> library.borrow("m1", "no-such-isbn"));
        assertThrows(IllegalArgumentException.class, () -> library.returnBook("no-such-loan"));
        assertThrows(IllegalArgumentException.class, () -> library.addMember("m1", "Again"));
    }

    @Test
    void aLoanCanBeReturnedOnlyOnce() {
        Loan loan = library.borrow("m1", EJ);
        library.returnBook(loan.id());

        assertThrows(IllegalArgumentException.class, () -> library.returnBook(loan.id()));
        assertEquals(1, library.available(EJ));
    }

    @Test
    void loanIdsAreUnique() {
        Loan a = library.borrow("m1", CC);
        Loan b = library.borrow("m2", CC);
        assertNotEquals(a.id(), b.id());
    }

    @Test
    void addingABookAgainAddsCopies() {
        library.addBook(EJ, "Effective Java", 2);
        assertEquals(3, library.available(EJ));
    }

    @Test
    void theSameBookTwiceIsRefused() {
        library.borrow("m1", CC);
        assertThrows(IllegalStateException.class, () -> library.borrow("m1", CC));
    }

    @Test
    void finesBlockBorrowingUntilPaid() {
        Loan loan = library.borrow("m1", EJ);
        clock.advanceDays(20);
        assertEquals(6, library.returnBook(loan.id()));

        assertThrows(LoanLimitException.class, () -> library.borrow("m1", CC));
        assertThrows(IllegalArgumentException.class, () -> library.payFine("m1", 7));
        assertThrows(IllegalArgumentException.class, () -> library.payFine("m1", 0));
        library.payFine("m1", 4);
        assertEquals(2, library.finesOwed("m1"));
        library.payFine("m1", 2);
        assertEquals(0, library.finesOwed("m1"));
        library.borrow("m1", CC);
    }

    @Test
    void finesAddUp() {
        Loan a = library.borrow("m1", EJ);
        Loan b = library.borrow("m1", CC);
        clock.advanceDays(15);
        library.returnBook(a.id());
        clock.advanceDays(2);
        library.returnBook(b.id());

        assertEquals(4, library.finesOwed("m1"));
    }

    @Test
    void loansOfListsCurrentLoansInBorrowingOrder() {
        Loan a = library.borrow("m1", CC);
        Loan b = library.borrow("m1", EJ);
        assertEquals(List.of(a, b), library.loansOf("m1"));

        library.returnBook(a.id());
        assertEquals(List.of(b), library.loansOf("m1"));
        assertEquals(List.of(), library.loansOf("m2"));
    }

    @Test
    void overdueListsLateLoansEarliestDueFirst() {
        Loan first = library.borrow("m1", CC);
        clock.advanceDays(2);
        Loan second = library.borrow("m2", CC);
        Loan third = library.borrow("m3", EJ);
        clock.advanceDays(14);
        assertEquals(List.of(first), library.overdue());

        clock.advanceDays(1);
        assertEquals(List.of(first, second, third), library.overdue());
        library.returnBook(second.id());
        assertEquals(List.of(first, third), library.overdue());
    }

    @Test
    void reservingNeedsTheBookToBeOut() {
        assertThrows(IllegalStateException.class, () -> library.reserve("m1", EJ));
        library.borrow("m1", EJ);
        assertThrows(IllegalStateException.class, () -> library.reserve("m1", EJ));
        library.reserve("m2", EJ);
        assertThrows(IllegalStateException.class, () -> library.reserve("m2", EJ));
    }

    @Test
    void aReturnedCopyIsHeldForTheReserver() {
        Loan loan = library.borrow("m1", EJ);
        library.reserve("m2", EJ);

        library.returnBook(loan.id());

        assertEquals(List.of("m2:" + EJ), notified);
        assertEquals(0, library.available(EJ));
        assertThrows(NotAvailableException.class, () -> library.borrow("m3", EJ));
        Loan held = library.borrow("m2", EJ);
        assertEquals("m2", held.memberId());
        assertEquals(0, library.available(EJ));
    }

    @Test
    void reservationsAreFirstComeFirstServed() {
        library.addMember("m4", "Kiran");
        Loan loan = library.borrow("m1", EJ);
        library.reserve("m3", EJ);
        library.reserve("m2", EJ);

        library.returnBook(loan.id());
        assertEquals(List.of("m3:" + EJ), notified);
        Loan l3 = library.borrow("m3", EJ);
        library.returnBook(l3.id());

        assertEquals(List.of("m3:" + EJ, "m2:" + EJ), notified);
        assertThrows(NotAvailableException.class, () -> library.borrow("m4", EJ));
        library.borrow("m2", EJ);
    }

    @Test
    void aReturnWithNobodyWaitingFreesTheCopy() {
        Loan loan = library.borrow("m1", EJ);
        library.returnBook(loan.id());

        assertEquals(1, library.available(EJ));
        assertEquals(List.of(), notified);
        library.borrow("m3", EJ);
    }

    @Test
    void finesUseCalendarDays() {
        clock = new MovableClock(Instant.parse("2026-03-02T23:30:00Z"));
        library = new Library(clock, (m, i) -> {});
        library.addBook(EJ, "Effective Java", 1);
        library.addMember("m1", "Asha");
        Loan loan = library.borrow("m1", EJ);
        clock.advanceDays(14);
        clock.now = clock.now.plus(Duration.ofMinutes(45)); // just past midnight: one day late

        assertEquals(1, library.returnBook(loan.id()));
    }

    static final class MovableClock extends Clock {
        private Instant now;

        MovableClock(Instant start) {
            this.now = start;
        }

        void advanceDays(int days) {
            now = now.plus(Duration.ofDays(days));
        }

        @Override
        public Instant instant() {
            return now;
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }
    }
}
