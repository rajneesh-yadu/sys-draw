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

/** Follow-up: premium members get more books, longer loans and no fines. */
class PremiumFollowUpTest {

    private MovableClock clock;
    private Library library;

    @BeforeEach
    void setUp() {
        clock = new MovableClock(Instant.parse("2026-03-02T10:00:00Z"));
        library = new Library(clock, (m, i) -> {});
        for (int i = 1; i <= 6; i++) library.addBook("isbn-" + i, "Book " + i, 1);
        library.addPremiumMember("p1", "Priya");
        library.addMember("m1", "Asha");
    }

    @Test
    void premiumMembersHoldFiveBooks() {
        for (int i = 1; i <= 5; i++) library.borrow("p1", "isbn-" + i);

        assertThrows(LoanLimitException.class, () -> library.borrow("p1", "isbn-6"));
    }

    @Test
    void premiumLoansLastTwentyEightDays() {
        assertEquals(LocalDate.of(2026, 3, 30), library.borrow("p1", "isbn-1").dueOn());
        assertEquals(LocalDate.of(2026, 3, 16), library.borrow("m1", "isbn-2").dueOn());
    }

    @Test
    void premiumMembersPayNoFines() {
        Loan loan = library.borrow("p1", "isbn-1");
        clock.advanceDays(40);

        assertEquals(0, library.returnBook(loan.id()));
        assertEquals(0, library.finesOwed("p1"));
    }

    @Test
    void standardMembersKeepTheirRules() {
        Loan loan = library.borrow("m1", "isbn-1");
        clock.advanceDays(16);
        assertEquals(2, library.returnBook(loan.id()));
        library.payFine("m1", 2);
        library.borrow("m1", "isbn-2");
        library.borrow("m1", "isbn-3");
        library.borrow("m1", "isbn-4");
        assertThrows(LoanLimitException.class, () -> library.borrow("m1", "isbn-5"));
    }

    @Test
    void premiumIdsMustBeNew() {
        assertThrows(IllegalArgumentException.class, () -> library.addPremiumMember("m1", "Again"));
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
