package maps;

/** The flyweight: heavy, immutable and shared (in a real app, decoded image bytes). */
public final class MarkerIcon {
    private final String kind;
    private final String image;

    MarkerIcon(String kind) {
        this.kind = kind;
        this.image = "<svg " + kind + ">";
    }

    public String drawAt(int x, int y) {
        return kind + "@" + x + "," + y;
    }
}
