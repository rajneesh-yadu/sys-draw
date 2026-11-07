package quotes;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class QuoteDeskTest {
    @Test
    void aNewQuoteStartsFromTheStandardLines() {
        Quote q = new QuoteDesk().newQuote("Acme");
        assertEquals("Acme [setup-fee=50000, support-1y=20000] total=70000 INR", q.summary());
    }

    @Test
    void changingOneQuoteLeavesTheStandardAlone() {
        QuoteDesk desk = new QuoteDesk();
        desk.newQuote("Acme").add("seats-10", 120000);
        assertEquals(70000, desk.standard().total());
        assertEquals(70000, desk.newQuote("Globex").total());
    }
}
