package fees;

public class FirstHourFree implements FeeStrategy {
    private final FeeStrategy then;

    public FirstHourFree(FeeStrategy then) {
        this.then = then;
    }

    @Override
    public int feeFor(int hours) {
        return hours <= 1 ? 0 : then.feeFor(hours - 1);
    }
}
