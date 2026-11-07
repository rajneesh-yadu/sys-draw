package notify;

public final class Notifications {
    private Notifications() {}

    public static Notifier forKind(String kind) {
        return kind.equals("sms") ? new SmsNotifier() : new EmailNotifier();
    }
}
