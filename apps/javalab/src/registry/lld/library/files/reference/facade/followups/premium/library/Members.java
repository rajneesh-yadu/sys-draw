package library;

import java.util.HashMap;
import java.util.Map;

/** The members, by id (a repository kept in memory). */
class Members {
    private final Map<String, Member> byId = new HashMap<>();

    /** A member with the standard rules. */
    void addStandard(String id, String name) {
        add(new Member(id, name, new StandardMembership()));
    }

    /** 5 books, 28 days, no fines. */
    void addPremium(String id, String name) {
        add(new Member(id, name, new PremiumMembership()));
    }

    private void add(Member member) {
        if (byId.putIfAbsent(member.id(), member) != null) {
            throw new IllegalArgumentException("Member exists: " + member.id());
        }
    }

    Member get(String id) {
        Member m = byId.get(id);
        if (m == null) throw new IllegalArgumentException("No member " + id);
        return m;
    }
}
