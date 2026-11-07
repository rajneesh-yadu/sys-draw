package alerts;

public final class Alerts {
    private Alerts() {}

    private static Channel channel(String name) {
        return name.equals("slack") ? new SlackChannel() : new EmailChannel();
    }

    public static Alert outage(String channel) {
        return new OutageAlert(channel(channel));
    }

    public static Alert reminder(String channel) {
        return new ReminderAlert(channel(channel));
    }
}
