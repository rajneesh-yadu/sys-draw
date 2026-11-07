package alerts;

/** The implementor: how a message gets out. */
public interface Channel {
    String send(String title, String body);
}
