package notify;

public final class Notifications {
    private Notifications() {}

    public static Notifier forKind(String kind) {
        return new Notifier(kind);
    }
}
