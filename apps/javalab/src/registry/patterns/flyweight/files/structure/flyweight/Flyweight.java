package flyweight;

/** Intrinsic (shared, immutable) state inside; extrinsic state passed in. */
public final class Flyweight {
    private final String intrinsic;

    Flyweight(String intrinsic) {
        this.intrinsic = intrinsic;
    }

    public String operation(int extrinsic) {
        return intrinsic + "@" + extrinsic;
    }
}
