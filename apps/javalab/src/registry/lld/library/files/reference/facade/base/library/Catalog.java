package library;

import java.util.HashMap;
import java.util.Map;

/** The books, by ISBN (a repository kept in memory). */
class Catalog {
    private final Map<String, Book> books = new HashMap<>();

    void add(String isbn, String title, int copies) {
        books.computeIfAbsent(isbn, i -> new Book(i, title)).addCopies(copies);
    }

    Book get(String isbn) {
        Book b = books.get(isbn);
        if (b == null) throw new IllegalArgumentException("No book " + isbn);
        return b;
    }
}
