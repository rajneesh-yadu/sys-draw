package ops;

import java.util.ArrayList;
import java.util.List;

public class Notifier {
    private final List<String> outbox = new ArrayList<>();

    public void send(String to, String text) {
        outbox.add(to + ": " + text);
    }

    public int sent() {
        return outbox.size();
    }
}
