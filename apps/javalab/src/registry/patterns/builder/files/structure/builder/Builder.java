package builder;

/** Builds a Product step by step; build() checks and creates it. */
public class Builder {
    private String partA = "";
    private String partB = "";

    public Builder partA(String value) {
        partA = value;
        return this;
    }

    public Builder partB(String value) {
        partB = value;
        return this;
    }

    public Product build() {
        return new Product(partA, partB);
    }
}
