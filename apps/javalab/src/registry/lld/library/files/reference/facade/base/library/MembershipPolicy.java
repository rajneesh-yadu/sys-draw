package library;

/** What a kind of membership allows (Strategy: the rules vary per member, the desk doesn't). */
interface MembershipPolicy {
    int maxLoans();

    int loanDays();

    /** The fine for returning {@code daysLate} days after the due day (daysLate > 0). */
    int fineFor(long daysLate);
}
