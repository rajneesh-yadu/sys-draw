package parking;

public class BikeFee implements FeeStrategy {
    @Override
    public int fee(int hours) {
        return 10 * hours;
    }
}
