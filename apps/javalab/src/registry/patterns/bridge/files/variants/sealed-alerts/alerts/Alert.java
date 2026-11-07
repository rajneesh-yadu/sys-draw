package alerts;

/** Java 17+: seal the abstraction side so the alert kinds are a closed, known set. */
public sealed abstract class Alert permits Alert.Outage, Alert.Reminder {
    protected final Channel channel;

    protected Alert(Channel channel) {
        this.channel = channel;
    }

    public abstract String fire(String service);

    public static final class Outage extends Alert {
        public Outage(Channel channel) {
            super(channel);
        }

        @Override
        public String fire(String service) {
            return channel.send("OUTAGE " + service, service + " is not responding");
        }
    }

    public static final class Reminder extends Alert {
        public Reminder(Channel channel) {
            super(channel);
        }

        @Override
        public String fire(String service) {
            return channel.send("Reminder", "rotate the API keys of " + service);
        }
    }
}
