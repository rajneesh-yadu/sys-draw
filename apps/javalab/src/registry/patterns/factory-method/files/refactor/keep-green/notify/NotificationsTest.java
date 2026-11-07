package notify;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class NotificationsTest {
    @Test
    void smsGoesByText() {
        assertEquals("sms +91-98: [sms] Your OTP is 4821", Notifications.forKind("sms").notify("+91-98", "Your OTP is 4821"));
    }

    @Test
    void emailIsTheDefault() {
        assertEquals("mail asha@shop.in: [email] Order shipped", Notifications.forKind("email").notify("asha@shop.in", "Order shipped"));
    }
}
