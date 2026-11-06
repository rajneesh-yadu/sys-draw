package fees;

public class FlatFee implements FeeStrategy {
    private final int amount;

    public FlatFee(int amount) {
        this.amount = amount;
    }

    @Override
    public int feeFor(int hours) {
        return amount;
    }
}
