package sessions;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import org.junit.jupiter.api.Test;

class SessionStoreTest {

    @Test
    void removesEveryExpiredSession() {
        SessionStore store = new SessionStore();
        store.add("ana", 10);
        store.add("bo", 20);
        store.add("cy", 5);
        store.add("di", 90);
        store.add("ed", 1);
        assertEquals(3, store.removeExpired(15));
        assertEquals(List.of("bo", "di"), store.users());
    }

    @Test
    void nothingExpired() {
        SessionStore store = new SessionStore();
        store.add("ana", 10);
        assertEquals(0, store.removeExpired(5));
        assertEquals(List.of("ana"), store.users());
    }
}
