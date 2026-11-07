package maps;

import java.util.ArrayList;
import java.util.List;

public class DeliveryMap {
    private final IconFactory icons = new IconFactory();
    private final List<Marker> markers = new ArrayList<>();

    public void add(String kind, int x, int y) {
        markers.add(new Marker(x, y, icons.icon(kind)));
    }

    public String render() {
        List<String> drawn = new ArrayList<>();
        for (Marker m : markers) drawn.add(m.draw());
        return String.join(" ", drawn);
    }

    public String stats() {
        return "markers=" + markers.size() + " icons=" + icons.created();
    }
}
