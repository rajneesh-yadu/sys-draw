package library;

/** No copy of the book can be lent to this member right now. */
public class NotAvailableException extends RuntimeException {
    public NotAvailableException(String isbn) {
        super("No copy available: " + isbn);
    }
}
