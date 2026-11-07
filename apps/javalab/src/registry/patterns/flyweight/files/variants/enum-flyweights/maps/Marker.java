package maps;

public record Marker(int x, int y, MarkerKind kind) {
    public String draw() {
        return kind.drawAt(x, y);
    }
}
