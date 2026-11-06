package fees;

/** FeeStrategy has one method, so strategies can be lambdas or method references. */
public final class Fees {
    private Fees() {}

    public static FeeStrategy hourly(int perHour) {
        return hours -> perHour * hours;
    }

    public static FeeStrategy flat(int amount) {
        return hours -> amount;
    }

    public static FeeStrategy firstHourFree(FeeStrategy then) {
        return hours -> hours <= 1 ? 0 : then.feeFor(hours - 1);
    }
}
