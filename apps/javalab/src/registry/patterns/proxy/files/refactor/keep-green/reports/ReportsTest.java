package reports;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.Set;
import org.junit.jupiter.api.Test;

class ReportsTest {
    private final Reports reports = ReportsModule.create(Set.of("asha"));

    @Test
    void anAdminCanOpenAReport() {
        assertEquals("report q3-revenue", reports.open("asha", "q3-revenue"));
    }

    @Test
    void anyoneElseIsRefused() {
        assertThrows(SecurityException.class, () -> reports.open("ravi", "q3-revenue"));
    }
}
