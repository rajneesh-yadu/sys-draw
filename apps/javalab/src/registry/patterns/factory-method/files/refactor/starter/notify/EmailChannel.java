package notify;

public class EmailChannel implements Channel {
    @Override
    public String kind() {
        return "email";
    }

    @Override
    public String deliver(String to, String text) {
        return "mail " + to + ": " + text;
    }
}
