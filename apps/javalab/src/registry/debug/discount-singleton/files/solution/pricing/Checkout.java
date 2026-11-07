package pricing;

import java.util.List;

/** One shopper's checkout, with their voucher's discount. */
public final class Checkout {
    private final PriceCalculator calculator;

    public Checkout(int discountPercent) {
        this.calculator = new PriceCalculator(discountPercent);
    }

    public long total(List<Long> cents) {
        return calculator.total(cents);
    }
}
