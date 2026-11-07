package alerts;

public class SlackChannel implements Channel {
    @Override
    public String send(String title, String body) {
        return "slack #ops: " + title + " - " + body;
    }
}
