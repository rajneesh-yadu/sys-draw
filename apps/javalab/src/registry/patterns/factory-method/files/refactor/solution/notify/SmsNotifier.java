package notify;

public class SmsNotifier extends Notifier {
    @Override
    protected Channel createChannel() {
        return new SmsChannel();
    }
}
