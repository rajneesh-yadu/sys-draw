package alerts;

import java.util.List;

/** Channel has one method, so an implementor can be a lambda: a webhook or a test recorder. */
public final class Channels {
    private Channels() {}

    public static Channel webhook(String url) {
        return (title, body) -> "POST " + url + " {" + title + ": " + body + "}";
    }

    public static Channel recordingInto(List<String> sent) {
        return (title, body) -> {
            sent.add(title);
            return "recorded " + title;
        };
    }
}
