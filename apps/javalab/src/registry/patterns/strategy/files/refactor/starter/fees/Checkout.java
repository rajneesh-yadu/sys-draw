package fees;

/** Prices a parking stay; every new plan adds a case here. */
public class Checkout {
    private final String plan;

    public Checkout(String plan) {
        this.plan = plan;
    }

    public static Checkout forPlan(String plan) {
        return new Checkout(plan);
    }

    public int total(int hours) {
        switch (plan) {
            case "hourly":
                return 40 * hours;
            case "flat":
                return 100;
            case "first-hour-free":
                return hours <= 1 ? 0 : 40 * (hours - 1);
            default:
                throw new IllegalArgumentException("unknown plan " + plan);
        }
    }
}
