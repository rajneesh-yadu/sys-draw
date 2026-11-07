package auth;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class SessionRegistryTest {

    @BeforeEach
    void clean() {
        SessionRegistry.reset();
    }

    @Test
    void loginCountsASession() {
        SessionRegistry.login("ana");
        assertEquals(1, SessionRegistry.active());
    }

    @Test
    void logoutReleasesTheSession() {
        for (int i = 0; i < 10_000; i++) {
            Session s = SessionRegistry.login("user" + i);
            SessionRegistry.logout(s);
        }
        assertEquals(0, SessionRegistry.active(), "sessions still held after logout");
    }
}
