package alerts;

public class Main {
    public static void main(String[] args) {
        Channel slack = new SlackChannel();
        Channel email = new EmailChannel();
        System.out.println(new OutageAlert(slack).fire("payments"));
        System.out.println(new OutageAlert(email).fire("payments"));
        System.out.println(new ReminderAlert(slack).fire("search"));
    }
}
