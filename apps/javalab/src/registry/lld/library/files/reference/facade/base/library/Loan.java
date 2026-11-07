package library;

import java.time.LocalDate;

/** A copy of a book lent to a member; {@code id} is unique in the library. */
public record Loan(String id, String memberId, String isbn, LocalDate borrowedOn, LocalDate dueOn) {}
