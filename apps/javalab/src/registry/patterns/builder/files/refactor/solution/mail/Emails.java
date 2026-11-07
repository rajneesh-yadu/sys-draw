package mail;

public final class Emails {
    private Emails() {}

    public static Email welcome(String to) {
        return Email.to(to).subject("Welcome").body("Thanks for signing up").build();
    }

    public static Email outage(String to, String service) {
        return Email.to(to)
                .subject(service + " is down")
                .body("We are on it")
                .cc("oncall@shop.in")
                .urgent()
                .build();
    }
}
