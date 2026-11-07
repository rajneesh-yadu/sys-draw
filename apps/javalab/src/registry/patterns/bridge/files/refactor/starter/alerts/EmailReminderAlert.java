package alerts;

public class EmailReminderAlert extends Alert {
    @Override
    public String fire(String service) {
        return "email oncall@shop.in: " + "Reminder" + " - " + "rotate the API keys of " + service;
    }
}
