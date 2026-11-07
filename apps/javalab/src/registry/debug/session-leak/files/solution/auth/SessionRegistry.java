package auth;

import java.util.HashMap;
import java.util.Map;

/** Every logged-in session, by id. */
public final class SessionRegistry {
    private static final Map<String, Session> SESSIONS = new HashMap<>();
    private static int next = 1;

    public static synchronized Session login(String user) {
        Session s = new Session("s" + next++, user);
        SESSIONS.put(s.id(), s);
        return s;
    }

    public static synchronized void logout(Session session) {
        SESSIONS.remove(session.id());
    }

    public static synchronized int active() {
        return SESSIONS.size();
    }

    public static synchronized void reset() {
        SESSIONS.clear();
    }

    private SessionRegistry() {}
}
