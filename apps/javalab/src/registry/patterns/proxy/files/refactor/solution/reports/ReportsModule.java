package reports;

import java.util.Set;

public final class ReportsModule {
    private ReportsModule() {}

    public static Reports create(Set<String> admins) {
        return new SecuredReports(new ReportStore(), admins);
    }
}
