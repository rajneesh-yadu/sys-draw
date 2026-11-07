package quotes;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotSame;
import static org.junit.jupiter.api.Assertions.fail;

import java.lang.reflect.Method;
import org.junit.jupiter.api.Test;

class QuoteDesignTest {
    private static Method copy() {
        try {
            return Quote.class.getMethod("copy");
        } catch (NoSuchMethodException e) {
            return fail("add a public Quote copy() method");
        }
    }

    @Test
    void aQuoteCopiesItself() throws Exception {
        assertEquals(Quote.class, copy().getReturnType());
    }

    @Test
    void theCopyIsDeep() throws Exception {
        Quote original = new Quote("INR");
        original.add("setup-fee", 50000);
        Quote copy = (Quote) copy().invoke(original);
        assertNotSame(original, copy);
        copy.add("seats-10", 120000);
        assertEquals(50000, original.total(), "adding to the copy must not change the original");
        assertEquals("(none) [setup-fee=50000] total=50000 INR", original.summary());
    }
}
