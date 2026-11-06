package fees;

/** The context: it owns the checkout flow and delegates pricing to its current strategy. */
public class Checkout {
    private FeeStrategy pricing;

    public Checkout(FeeStrategy pricing) {
        this.pricing = pricing;
    }

    public void use(FeeStrategy pricing) {
        this.pricing = pricing;
    }

    public int total(int hours) {
        return pricing.feeFor(hours);
    }
}
