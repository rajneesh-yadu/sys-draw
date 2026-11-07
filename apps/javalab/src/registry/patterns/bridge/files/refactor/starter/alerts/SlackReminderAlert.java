package alerts;

public class SlackReminderAlert extends Alert {
    @Override
    public String fire(String service) {
        return "slack #ops: " + "Reminder" + " - " + "rotate the API keys of " + service;
    }
}
