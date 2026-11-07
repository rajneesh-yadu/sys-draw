package shop;

import java.util.ArrayList;
import java.util.List;

class Notifications {
    private final List<String> sent = new ArrayList<>();

    void send(String customer, String text) {
        sent.add(customer + ": " + text);
    }

    List<String> sent() {
        return sent;
    }
}
