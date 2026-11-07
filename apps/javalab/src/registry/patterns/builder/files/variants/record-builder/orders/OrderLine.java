package orders;

/** A record keeps the data immutable; a nested builder adds defaults and named steps. */
public record OrderLine(String sku, int quantity, long unitPaise, String note) {
    public OrderLine {
        if (quantity <= 0) throw new IllegalArgumentException("quantity must be positive");
    }

    public static Builder builder(String sku) {
        return new Builder(sku);
    }

    public static final class Builder {
        private final String sku;
        private int quantity = 1;
        private long unitPaise;
        private String note = "";

        private Builder(String sku) {
            this.sku = sku;
        }

        public Builder quantity(int quantity) {
            this.quantity = quantity;
            return this;
        }

        public Builder unitPaise(long unitPaise) {
            this.unitPaise = unitPaise;
            return this;
        }

        public Builder note(String note) {
            this.note = note;
            return this;
        }

        public OrderLine build() {
            return new OrderLine(sku, quantity, unitPaise, note);
        }
    }
}
