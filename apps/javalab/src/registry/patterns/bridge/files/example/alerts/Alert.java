package alerts;

/** The abstraction: what kind of alert. Holds the bridge to a Channel. */
public abstract class Alert {
    protected final Channel channel;

    protected Alert(Channel channel) {
        this.channel = channel;
    }

    public abstract String fire(String service);
}
