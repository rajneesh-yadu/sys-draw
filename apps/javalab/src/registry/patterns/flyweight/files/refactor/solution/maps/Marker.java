package maps;

/** Only the position is per marker; the icon is shared. */
public record Marker(int x, int y, MarkerIcon icon) {
    public String draw() {
        return icon.drawAt(x, y);
    }
}
