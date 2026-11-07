package library;

/** 3 books, 14 days, 1 per day late. */
class StandardMembership implements MembershipPolicy {
    @Override
    public int maxLoans() {
        return 3;
    }

    @Override
    public int loanDays() {
        return 14;
    }

    @Override
    public int fineFor(long daysLate) {
        return (int) daysLate;
    }
}
