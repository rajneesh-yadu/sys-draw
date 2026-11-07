package library;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Visible tests: run them with Test. More (hidden) tests run when you score your design. */
class LibraryTest {

    private MovableClock clock;
    private final List<String> notified = new ArrayList<>();
    private Library library;

    @BeforeEach
    void setUp() {
        clock = new MovableClock(Instant.parse("2026-03-02T10:00:00Z"));
        library = new Library(clock, (member, isbn) -> notified.add(member + ":" + isbn));
        library.addBook("978-0134685991", "Effective Java", 2);
        library.addMember("m1", "Asha");
        library.addMember("m2", "Ravi");
    }

    @Test
    void borrowingLendsACopyForFourteenDays() {
        Loan loan = library.borrow("m1", "978-0134685991");

        assertEquals("m1", loan.memberId());
        assertEquals(LocalDate.of(2026, 3, 2), loan.borrowedOn());
        assertEquals(LocalDate.of(2026, 3, 16), loan.dueOn());
        assertEquals(1, library.available("978-0134685991"));
        assertEquals(List.of(loan), library.loansOf("m1"));
    }

    @Test
    void returningOnTimeCostsNothing() {
        Loan loan = library.borrow("m1", "978-0134685991");
        clock.advanceDays(14);

        assertEquals(0, library.returnBook(loan.id()));
        assertEquals(2, library.available("978-0134685991"));
        assertEquals(List.of(), library.loansOf("m1"));
    }

    @Test
    void returningLateCostsOnePerDay() {
        Loan loan = library.borrow("m1", "978-0134685991");
        clock.advanceDays(17);

        assertEquals(3, library.returnBook(loan.id()));
        assertEquals(3, library.finesOwed("m1"));
    }

    @Test
    void noFreeCopyNoLoan() {
        library.borrow("m1", "978-0134685991");
        library.borrow("m2", "978-0134685991");
        library.addMember("m3", "Meera");

        assertThrows(NotAvailableException.class, () -> library.borrow("m3", "978-0134685991"));
    }

    @Test
    void aMemberHoldsAtMostThreeBooks() {
        for (int i = 1; i <= 4; i++) library.addBook("isbn-" + i, "Book " + i, 1);
        library.borrow("m1", "isbn-1");
        library.borrow("m1", "isbn-2");
        library.borrow("m1", "isbn-3");

        assertThrows(LoanLimitException.class, () -> library.borrow("m1", "isbn-4"));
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
