package notify;

/** Sends a notification; subclasses decide which channel. */
public abstract class Notifier {
    protected abstract Channel createChannel();

    public String notify(String to, String text) {
        Channel channel = createChannel();
        return channel.deliver(to, "[" + channel.kind() + "] " + text);
    }
}
