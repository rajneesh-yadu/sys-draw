package pricing;

import java.util.List;

/** Totals a basket after a percentage discount. */
public final class PriceCalculator {
    private static final PriceCalculator INSTANCE = new PriceCalculator();

    private int discountPercent;

    private PriceCalculator() {}

    public static PriceCalculator getInstance() {
        return INSTANCE;
    }

    public void setDiscount(int percent) {
        this.discountPercent = percent;
    }

    public long total(List<Long> cents) {
        long sum = cents.stream().mapToLong(Long::longValue).sum();
        return sum - sum * discountPercent / 100;
    }
}
