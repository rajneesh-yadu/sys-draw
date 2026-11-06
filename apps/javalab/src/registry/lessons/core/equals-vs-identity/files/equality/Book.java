package equality;

import java.util.Objects;

public class Book {
    private final String isbn;

    Book(String isbn) {
        this.isbn = isbn;
    }

    @Override
    public boolean equals(Object other) {
        if (this == other) return true;
        if (!(other instanceof Book book)) return false;
        return isbn.equals(book.isbn);
    }

    @Override
    public int hashCode() {
        return Objects.hash(isbn);
    }
}
