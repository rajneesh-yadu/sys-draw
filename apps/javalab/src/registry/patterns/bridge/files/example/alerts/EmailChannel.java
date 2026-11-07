package alerts;

public class EmailChannel implements Channel {
    @Override
    public String send(String title, String body) {
        return "email oncall@shop.in: " + title + " - " + body;
    }
}
