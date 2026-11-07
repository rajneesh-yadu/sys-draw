package alerts;

public class ReminderAlert extends Alert {
    public ReminderAlert(Channel channel) {
        super(channel);
    }

    @Override
    public String fire(String service) {
        return channel.send("Reminder", "rotate the API keys of " + service);
    }
}
