package hashing;

/** An employee badge with a deliberately bad hashCode: every badge lands in the same bucket. */
public class Badge {
    private final int id;

    Badge(int id) {
        this.id = id;
    }

    @Override
    public int hashCode() {
        return 42;
    }

    @Override
    public boolean equals(Object o) {
        return o instanceof Badge other && other.id == id;
    }
}
