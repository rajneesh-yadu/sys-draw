package builder;

/** Optional: knows a common recipe of steps. */
public class Director {
    public Product standard(Builder builder) {
        return builder.partA("a").partB("b").build();
    }
}
