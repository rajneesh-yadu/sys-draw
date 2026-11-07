package fees;

import java.util.Map;

/** Delegates pricing to its strategy; plans are looked up, not switched on. */
public class Checkout {
    private static final Map<String, FeeStrategy> PLANS = Map.of(
            "hourly", new HourlyFee(40),
            "flat", new FlatFee(100),
            "first-hour-free", new FirstHourFree(new HourlyFee(40)));

    private final FeeStrategy pricing;

    public Checkout(FeeStrategy pricing) {
        this.pricing = pricing;
    }

    public static Checkout forPlan(String plan) {
        FeeStrategy pricing = PLANS.get(plan);
        if (pricing == null) throw new IllegalArgumentException("unknown plan " + plan);
        return new Checkout(pricing);
    }

    public int total(int hours) {
        return pricing.feeFor(hours);
    }
}
