package library;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Follow-up: renew a loan once. */
class RenewalFollowUpTest {

    private MovableClock clock;
    private Library library;

    @BeforeEach
    void setUp() {
        clock = new MovableClock(Instant.parse("2026-03-02T10:00:00Z"));
        library = new Library(clock, (m, i) -> {});
        library.addBook("isbn-1", "Book 1", 1);
        library.addMember("m1", "Asha");
        library.addMember("m2", "Ravi");
    }

    @Test
    void renewingAddsOneLoanPeriodToTheDueDay() {
        Loan loan = library.borrow("m1", "isbn-1");
        clock.advanceDays(10);

        Loan renewed = library.renew(loan.id());

        assertEquals(loan.id(), renewed.id());
        assertEquals(LocalDate.of(2026, 3, 30), renewed.dueOn());
        assertEquals(java.util.List.of(renewed), library.loansOf("m1"));
        clock.advanceDays(18);
        assertEquals(0, library.returnBook(loan.id()));
    }

    @Test
    void aLoanIsRenewedOnlyOnce() {
        Loan loan = library.borrow("m1", "isbn-1");
        library.renew(loan.id());

        assertThrows(IllegalStateException.class, () -> library.renew(loan.id()));
    }

    @Test
    void anOverdueLoanCannotBeRenewed() {
        Loan loan = library.borrow("m1", "isbn-1");
        clock.advanceDays(15);

        assertThrows(IllegalStateException.class, () -> library.renew(loan.id()));
    }

    @Test
    void aReservedBookCannotBeRenewed() {
        Loan loan = library.borrow("m1", "isbn-1");
        library.reserve("m2", "isbn-1");

        assertThrows(IllegalStateException.class, () -> library.renew(loan.id()));
    }

    @Test
    void unknownOrReturnedLoansCannotBeRenewed() {
        Loan loan = library.borrow("m1", "isbn-1");
        library.returnBook(loan.id());

        assertThrows(IllegalArgumentException.class, () -> library.renew(loan.id()));
        assertThrows(IllegalArgumentException.class, () -> library.renew("nope"));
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
