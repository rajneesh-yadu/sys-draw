package mail;

/** Telescoping constructors: which String is which? */
public class Email {
    private final String to;
    private final String subject;
    private final String body;
    private final String cc;
    private final boolean urgent;

    public Email(String to, String subject) {
        this(to, subject, "");
    }

    public Email(String to, String subject, String body) {
        this(to, subject, body, "", false);
    }

    public Email(String to, String subject, String body, String cc, boolean urgent) {
        this.to = to;
        this.subject = subject;
        this.body = body;
        this.cc = cc;
        this.urgent = urgent;
    }

    public String render() {
        StringBuilder out = new StringBuilder("To: " + to + " | Subject: " + subject);
        if (!cc.isEmpty()) out.append(" | Cc: ").append(cc);
        if (urgent) out.append(" | URGENT");
        return out.append(" | ").append(body).toString();
    }
}
