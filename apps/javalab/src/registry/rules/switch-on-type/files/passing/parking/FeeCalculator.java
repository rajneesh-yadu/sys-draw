package parking;

public class FeeCalculator {
    private final FeeStrategy strategy;

    public FeeCalculator(FeeStrategy strategy) {
        this.strategy = strategy;
    }

    public int fee(int hours, Weekday day) {
        int base = strategy.fee(hours);
        switch (day) {
            case SATURDAY:
            case SUNDAY:
                return base / 2;
            default:
                return base;
        }
    }
}
