package fees;

public class HourlyFee implements FeeStrategy {
    private final int perHour;

    public HourlyFee(int perHour) {
        this.perHour = perHour;
    }

    @Override
    public int feeFor(int hours) {
        return perHour * hours;
    }
}
