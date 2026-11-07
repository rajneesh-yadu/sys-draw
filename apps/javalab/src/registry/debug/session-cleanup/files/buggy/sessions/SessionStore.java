package sessions;

import java.util.ArrayList;
import java.util.List;

/** Logged-in sessions; each expires at a given minute of the day. */
public final class SessionStore {
    private final List<Session> sessions = new ArrayList<>();

    public void add(String user, int expiresAtMinute) {
        sessions.add(new Session(user, expiresAtMinute));
    }

    /** Drops every session that expired before {@code nowMinute}; returns how many. */
    public int removeExpired(int nowMinute) {
        int removed = 0;
        for (Session s : sessions) {
            if (s.expiresAtMinute() < nowMinute) {
                sessions.remove(s);
                removed++;
            }
        }
        return removed;
    }

    public List<String> users() {
        return sessions.stream().map(Session::user).toList();
    }
}
