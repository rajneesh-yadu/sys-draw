package access;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class AccessTest {

    @Test
    void adminsFromTheUserFileCanDelete() {
        assertTrue(Access.canDelete(User.parse("alice:admin")));
    }

    @Test
    void viewersCannotDelete() {
        assertFalse(Access.canDelete(User.parse("bob:viewer")));
    }
}
