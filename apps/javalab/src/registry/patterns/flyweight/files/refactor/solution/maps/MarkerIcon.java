package maps;

import java.util.concurrent.atomic.AtomicInteger;

/** Heavy: in a real app this holds decoded image bytes. */
public final class MarkerIcon {
    private static final AtomicInteger CREATED = new AtomicInteger();

    private final String kind;
    private final String image;

    MarkerIcon(String kind) {
        this.kind = kind;
        this.image = "<svg " + kind + ">";
        CREATED.incrementAndGet();
    }

    /** How many icons were ever created (to check memory use). */
    public static int created() {
        return CREATED.get();
    }

    public String drawAt(int x, int y) {
        return kind + "@" + x + "," + y;
    }
}
