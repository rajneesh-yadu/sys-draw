package sets;

/** Bug on purpose: equals without hashCode. Equal pixels get different identity hash codes. */
public class Pixel {
    private final int x;
    private final int y;

    Pixel(int x, int y) {
        this.x = x;
        this.y = y;
    }

    @Override
    public boolean equals(Object o) {
        return o instanceof Pixel p && p.x == x && p.y == y;
    }
}
