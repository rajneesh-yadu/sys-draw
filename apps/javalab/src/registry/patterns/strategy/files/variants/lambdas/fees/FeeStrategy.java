package fees;

/** How much a parking stay of a given length costs. */
public interface FeeStrategy {
    int feeFor(int hours);
}
