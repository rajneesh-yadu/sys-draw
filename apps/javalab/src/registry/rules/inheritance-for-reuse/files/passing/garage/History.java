package garage;

import java.util.ArrayList;
import java.util.List;

public class History {
    private final List<String> events = new ArrayList<>();

    public void record(String event) {
        events.add(event);
    }
}
