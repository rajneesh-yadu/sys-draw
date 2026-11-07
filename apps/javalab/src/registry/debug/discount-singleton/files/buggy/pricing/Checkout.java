package pricing;

import java.util.List;

/** One shopper's checkout, with their voucher's discount. */
public final class Checkout {
    public Checkout(int discountPercent) {
        PriceCalculator.getInstance().setDiscount(discountPercent);
    }

    public long total(List<Long> cents) {
        return PriceCalculator.getInstance().total(cents);
    }
}
