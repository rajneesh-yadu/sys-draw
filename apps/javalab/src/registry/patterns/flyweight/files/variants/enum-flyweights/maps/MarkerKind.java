package maps;

/** When the set of kinds is fixed, enum constants are ready-made flyweights: no factory needed. */
public enum MarkerKind {
    RESTAURANT("<svg restaurant>"),
    RIDER("<svg rider>"),
    CUSTOMER("<svg customer>");

    private final String image;

    MarkerKind(String image) {
        this.image = image;
    }

    public String drawAt(int x, int y) {
        return name().toLowerCase() + "@" + x + "," + y;
    }
}
