package parking;

public class HourlyFee implements FeeStrategy {
    private final int rate;

    public HourlyFee(int rate) {
        this.rate = rate;
    }

    @Override
    public int fee(int hours) {
        return rate * hours;
    }
}
