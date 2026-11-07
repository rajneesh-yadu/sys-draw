package notify;

public class EmailNotifier extends Notifier {
    @Override
    protected Channel createChannel() {
        return new EmailChannel();
    }
}
