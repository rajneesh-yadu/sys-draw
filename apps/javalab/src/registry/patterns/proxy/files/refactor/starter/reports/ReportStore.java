package reports;

import java.util.Set;

/** Reads reports, and also decides who may read them. */
public class ReportStore implements Reports {
    private final Set<String> admins;

    public ReportStore(Set<String> admins) {
        this.admins = admins;
    }

    @Override
    public String open(String user, String reportId) {
        if (!admins.contains(user)) throw new SecurityException(user + " may not open " + reportId);
        return "report " + reportId;
    }
}
