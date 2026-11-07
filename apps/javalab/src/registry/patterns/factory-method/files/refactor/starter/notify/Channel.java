package notify;

public interface Channel {
    String kind();

    String deliver(String to, String text);
}
