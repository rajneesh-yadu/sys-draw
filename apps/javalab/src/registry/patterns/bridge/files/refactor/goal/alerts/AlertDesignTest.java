package alerts;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.fail;

import java.lang.reflect.Field;
import org.junit.jupiter.api.Test;

class AlertDesignTest {
    @Test
    void alertHoldsAChannel() {
        Class<?> channel;
        try {
            channel = Class.forName("alerts.Channel");
        } catch (ClassNotFoundException e) {
            fail("add the alerts.Channel interface");
            return;
        }
        assertTrue(channel.isInterface(), "Channel is an interface");
        boolean bridged = false;
        for (Field f : Alert.class.getDeclaredFields()) bridged |= f.getType() == channel;
        assertTrue(bridged, "Alert keeps a Channel field: the bridge");
    }

    @Test
    void noClassPerCombination() {
        for (String name : new String[] {"SlackOutageAlert", "EmailOutageAlert", "SlackReminderAlert", "EmailReminderAlert"}) {
            assertThrows(ClassNotFoundException.class, () -> Class.forName("alerts." + name), "remove " + name);
        }
    }
}
