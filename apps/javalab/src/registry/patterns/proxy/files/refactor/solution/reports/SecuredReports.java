package reports;

import java.util.Set;

/** A protection proxy: checks access, then forwards to the real Reports. */
public class SecuredReports implements Reports {
    private final Reports target;
    private final Set<String> admins;

    public SecuredReports(Reports target, Set<String> admins) {
        this.target = target;
        this.admins = admins;
    }

    @Override
    public String open(String user, String reportId) {
        if (!admins.contains(user)) throw new SecurityException(user + " may not open " + reportId);
        return target.open(user, reportId);
    }
}
