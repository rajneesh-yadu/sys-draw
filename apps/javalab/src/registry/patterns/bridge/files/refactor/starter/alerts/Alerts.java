package alerts;

public final class Alerts {
    private Alerts() {}

    public static Alert outage(String channel) {
        return channel.equals("slack") ? new SlackOutageAlert() : new EmailOutageAlert();
    }

    public static Alert reminder(String channel) {
        return channel.equals("slack") ? new SlackReminderAlert() : new EmailReminderAlert();
    }
}
