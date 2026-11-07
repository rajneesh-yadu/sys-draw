package maps;

/** Light and per object: only the position, plus a reference to a shared icon. */
public record Marker(int x, int y, MarkerIcon icon) {
    public String draw() {
        return icon.drawAt(x, y);
    }
}
