package pricing;

import java.util.List;

/** Totals a basket after a percentage discount. One per checkout. */
public final class PriceCalculator {
    private final int discountPercent;

    public PriceCalculator(int discountPercent) {
        this.discountPercent = discountPercent;
    }

    public long total(List<Long> cents) {
        long sum = cents.stream().mapToLong(Long::longValue).sum();
        return sum - sum * discountPercent / 100;
    }
}
