package library;

/** 5 books, 28 days, no fines. */
class PremiumMembership implements MembershipPolicy {
    @Override
    public int maxLoans() {
        return 5;
    }

    @Override
    public int loanDays() {
        return 28;
    }

    @Override
    public int fineFor(long daysLate) {
        return 0;
    }
}
