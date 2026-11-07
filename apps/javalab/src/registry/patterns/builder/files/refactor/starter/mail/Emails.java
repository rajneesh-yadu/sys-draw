package mail;

public final class Emails {
    private Emails() {}

    public static Email welcome(String to) {
        return new Email(to, "Welcome", "Thanks for signing up");
    }

    public static Email outage(String to, String service) {
        return new Email(to, service + " is down", "We are on it", "oncall@shop.in", true);
    }
}
