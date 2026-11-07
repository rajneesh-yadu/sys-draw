package alerts;

/** Every alert kind times every channel is its own class. */
public abstract class Alert {
    public abstract String fire(String service);
}
