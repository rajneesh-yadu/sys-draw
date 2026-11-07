package alerts;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class AlertsTest {
    @Test
    void outageOnSlack() {
        assertEquals("slack #ops: OUTAGE payments - payments is not responding", Alerts.outage("slack").fire("payments"));
    }

    @Test
    void outageByEmail() {
        assertEquals("email oncall@shop.in: OUTAGE payments - payments is not responding", Alerts.outage("email").fire("payments"));
    }

    @Test
    void reminderOnSlack() {
        assertEquals("slack #ops: Reminder - rotate the API keys of search", Alerts.reminder("slack").fire("search"));
    }

    @Test
    void reminderByEmail() {
        assertEquals("email oncall@shop.in: Reminder - rotate the API keys of search", Alerts.reminder("email").fire("search"));
    }
}
