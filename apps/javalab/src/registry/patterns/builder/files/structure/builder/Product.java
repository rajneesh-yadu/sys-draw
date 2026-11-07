package builder;

public class Product {
    private final String partA;
    private final String partB;

    Product(String partA, String partB) {
        this.partA = partA;
        this.partB = partB;
    }

    public String describe() {
        return partA + "+" + partB;
    }
}
