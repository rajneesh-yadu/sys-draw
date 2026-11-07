package mail;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class EmailsTest {
    @Test
    void welcomeEmail() {
        assertEquals("To: asha@shop.in | Subject: Welcome | Thanks for signing up", Emails.welcome("asha@shop.in").render());
    }

    @Test
    void outageEmailIsUrgentAndCopiesOncall() {
        assertEquals(
                "To: ops@shop.in | Subject: payments is down | Cc: oncall@shop.in | URGENT | We are on it",
                Emails.outage("ops@shop.in", "payments").render());
    }
}
