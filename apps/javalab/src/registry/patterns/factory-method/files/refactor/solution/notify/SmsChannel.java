package notify;

public class SmsChannel implements Channel {
    @Override
    public String kind() {
        return "sms";
    }

    @Override
    public String deliver(String to, String text) {
        return "sms " + to + ": " + text;
    }
}
