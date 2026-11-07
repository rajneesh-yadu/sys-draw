package shop;

import java.util.ArrayList;
import java.util.List;

public class Notifications {
    private final List<String> sent = new ArrayList<>();

    public void send(String customer, String text) {
        sent.add(customer + ": " + text);
    }

    public List<String> sent() {
        return sent;
    }
}
