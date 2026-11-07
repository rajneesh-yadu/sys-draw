package mail;

/**
 * Step builder: each step returns an interface that only offers the next required step, so
 * `Email.to(x).build()` without a subject does not compile. Required fields are checked by the
 * compiler instead of at runtime.
 */
public final class Email {
    private final String to;
    private final String subject;
    private final String body;

    private Email(String to, String subject, String body) {
        this.to = to;
        this.subject = subject;
        this.body = body;
    }

    public interface SubjectStep {
        BodyStep subject(String subject);
    }

    public interface BodyStep {
        Email body(String body);
    }

    public static SubjectStep to(String to) {
        return subject -> body -> new Email(to, subject, body);
    }

    public String render() {
        return "To: " + to + " | Subject: " + subject + " | " + body;
    }
}
