package notify;

/** Sends a notification; decides inline which channel to build. */
public class Notifier {
    private final String kind;

    public Notifier(String kind) {
        this.kind = kind;
    }

    public String notify(String to, String text) {
        Channel channel;
        if (kind.equals("sms")) {
            channel = new SmsChannel();
        } else {
            channel = new EmailChannel();
        }
        return channel.deliver(to, "[" + channel.kind() + "] " + text);
    }
}
