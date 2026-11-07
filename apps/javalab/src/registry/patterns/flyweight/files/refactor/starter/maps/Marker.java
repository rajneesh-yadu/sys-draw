package maps;

/** Every marker builds its own copy of the icon. */
public class Marker {
    private final int x;
    private final int y;
    private final MarkerIcon icon;

    public Marker(String kind, int x, int y) {
        this.x = x;
        this.y = y;
        this.icon = new MarkerIcon(kind);
    }

    public String draw() {
        return icon.drawAt(x, y);
    }
}
