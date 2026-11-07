package reports;

/** Only reads reports. */
public class ReportStore implements Reports {
    @Override
    public String open(String user, String reportId) {
        return "report " + reportId;
    }
}
