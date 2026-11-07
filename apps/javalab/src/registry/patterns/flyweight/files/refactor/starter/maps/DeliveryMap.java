package maps;

import java.util.ArrayList;
import java.util.List;

public class DeliveryMap {
    private final List<Marker> markers = new ArrayList<>();

    public void add(String kind, int x, int y) {
        markers.add(new Marker(kind, x, y));
    }

    public String render() {
        List<String> drawn = new ArrayList<>();
        for (Marker m : markers) drawn.add(m.draw());
        return String.join(" ", drawn);
    }
}
