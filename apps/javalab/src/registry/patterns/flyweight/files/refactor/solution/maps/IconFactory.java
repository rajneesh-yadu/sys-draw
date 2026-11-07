package maps;

import java.util.HashMap;
import java.util.Map;

/** The flyweight factory: one icon per kind, created on first use and shared after that. */
public class IconFactory {
    private final Map<String, MarkerIcon> icons = new HashMap<>();

    public MarkerIcon icon(String kind) {
        MarkerIcon icon = icons.get(kind);
        if (icon == null) {
            icon = new MarkerIcon(kind);
            icons.put(kind, icon);
        }
        return icon;
    }

    public int created() {
        return icons.size();
    }
}
