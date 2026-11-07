package library;

/** The member may not borrow more right now (too many loans, or unpaid fines). */
public class LoanLimitException extends RuntimeException {
    public LoanLimitException(String message) {
        super(message);
    }
}
