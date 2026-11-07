package library;

/** A member, their membership rules and the fines they owe. */
class Member {
    private final String id;
    private final String name;
    private final MembershipPolicy policy;
    private int fines;

    Member(String id, String name, MembershipPolicy policy) {
        this.id = id;
        this.name = name;
        this.policy = policy;
    }

    String id() {
        return id;
    }

    String name() {
        return name;
    }

    MembershipPolicy policy() {
        return policy;
    }

    /** Throws when this member may not take one more loan. */
    void checkMayBorrow(int currentLoans) {
        if (fines > 0) throw new LoanLimitException(id + " owes " + fines);
        if (currentLoans >= policy.maxLoans()) {
            throw new LoanLimitException(id + " already has " + currentLoans + " loans");
        }
    }

    /** Charge the fine for a late return and return it. */
    int chargeLate(long daysLate) {
        int fine = daysLate > 0 ? policy.fineFor(daysLate) : 0;
        fines += fine;
        return fine;
    }

    int fines() {
        return fines;
    }

    void pay(int amount) {
        if (amount <= 0 || amount > fines) {
            throw new IllegalArgumentException("Can pay 1.." + fines + ", not " + amount);
        }
        fines -= amount;
    }
}
