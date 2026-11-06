package parking;

/** No free spot fits the vehicle. */
public class LotFullException extends RuntimeException {
    public LotFullException(String message) {
        super(message);
    }
}
