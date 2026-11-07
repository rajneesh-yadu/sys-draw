package exports;

public class JsonReportJob extends ReportJob {
    @Override
    protected Exporter createExporter() {
        return new JsonExporter();
    }
}
