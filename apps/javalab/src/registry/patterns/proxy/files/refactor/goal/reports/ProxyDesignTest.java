package reports;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.fail;

import java.util.Set;
import org.junit.jupiter.api.Test;

class ProxyDesignTest {
    private static Class<?> secured() {
        try {
            return Class.forName("reports.SecuredReports");
        } catch (ClassNotFoundException e) {
            return fail("add reports.SecuredReports");
        }
    }

    @Test
    void theProxyWrapsAnyReports() {
        Class<?> proxy = secured();
        assertTrue(Reports.class.isAssignableFrom(proxy), "SecuredReports implements Reports");
        assertDoesNotThrow(() -> proxy.getConstructor(Reports.class, Set.class), "add SecuredReports(Reports target, Set<String> admins)");
    }

    @Test
    void theStoreNoLongerChecksAccess() {
        assertEquals(0, ReportStore.class.getDeclaredFields().length, "ReportStore keeps no access-control state");
    }
}
