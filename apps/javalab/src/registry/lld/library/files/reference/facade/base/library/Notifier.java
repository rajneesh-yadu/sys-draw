package library;

/** Tells a member that a reserved book is waiting for them (email, SMS... out of scope). */
public interface Notifier {
    void bookReady(String memberId, String isbn);
}
