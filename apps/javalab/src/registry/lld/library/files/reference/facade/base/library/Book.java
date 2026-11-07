package library;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Optional;

/** A title and its copies: how many exist, are lent, are held for reservations, and who waits. */
class Book {
    private final String isbn;
    private final String title;
    private int copies;
    private int lent;
    private final List<String> heldFor = new ArrayList<>();
    private final Deque<String> waiting = new ArrayDeque<>();

    Book(String isbn, String title) {
        this.isbn = isbn;
        this.title = title;
    }

    String isbn() {
        return isbn;
    }

    String title() {
        return title;
    }

    void addCopies(int n) {
        if (n < 1) throw new IllegalArgumentException("copies must be at least 1");
        copies += n;
    }

    /** Copies neither lent nor held. */
    int available() {
        return copies - lent - heldFor.size();
    }

    boolean canLendTo(String memberId) {
        return heldFor.contains(memberId) || available() > 0;
    }

    void lendTo(String memberId) {
        if (!heldFor.remove(memberId)) {
            if (available() == 0) throw new NotAvailableException(isbn);
        }
        lent++;
    }

    /** A copy comes back; if someone waits it is held for them and they are returned. */
    Optional<String> giveBack() {
        lent--;
        String next = waiting.poll();
        if (next == null) return Optional.empty();
        heldFor.add(next);
        return Optional.of(next);
    }

    void reserve(String memberId) {
        if (canLendTo(memberId)) throw new IllegalStateException("A copy is available: borrow it");
        if (waiting.contains(memberId)) throw new IllegalStateException("Already reserved");
        waiting.add(memberId);
    }

    boolean hasWaiting() {
        return !waiting.isEmpty();
    }
}
