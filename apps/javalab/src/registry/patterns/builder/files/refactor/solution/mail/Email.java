package mail;

public final class Email {
    private final String to;
    private final String subject;
    private final String body;
    private final String cc;
    private final boolean urgent;

    private Email(Builder b) {
        to = b.to;
        subject = b.subject;
        body = b.body;
        cc = b.cc;
        urgent = b.urgent;
    }

    public static Builder to(String to) {
        return new Builder(to);
    }

    public String render() {
        StringBuilder out = new StringBuilder("To: " + to + " | Subject: " + subject);
        if (!cc.isEmpty()) out.append(" | Cc: ").append(cc);
        if (urgent) out.append(" | URGENT");
        return out.append(" | ").append(body).toString();
    }

    public static final class Builder {
        private final String to;
        private String subject = "";
        private String body = "";
        private String cc = "";
        private boolean urgent;

        private Builder(String to) {
            this.to = to;
        }

        public Builder subject(String subject) {
            this.subject = subject;
            return this;
        }

        public Builder body(String body) {
            this.body = body;
            return this;
        }

        public Builder cc(String cc) {
            this.cc = cc;
            return this;
        }

        public Builder urgent() {
            this.urgent = true;
            return this;
        }

        public Email build() {
            if (subject.isBlank()) throw new IllegalStateException("subject is required");
            return new Email(this);
        }
    }
}
