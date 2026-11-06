package parking;

public class CarFee implements FeeStrategy {
    @Override
    public int fee(int hours) {
        return 20 * hours;
    }
}
