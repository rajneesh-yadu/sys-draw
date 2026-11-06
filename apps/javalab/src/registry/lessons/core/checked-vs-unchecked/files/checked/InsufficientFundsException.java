package checked;

public class InsufficientFundsException extends Exception {
    final int shortBy;

    InsufficientFundsException(int shortBy) {
        super("short by " + shortBy);
        this.shortBy = shortBy;
    }
}
