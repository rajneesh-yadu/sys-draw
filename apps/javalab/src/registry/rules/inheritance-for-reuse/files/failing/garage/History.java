package garage;

import java.util.ArrayList;

public class History extends ArrayList<String> {
    public void record(String event) {
        add(event);
    }
}
