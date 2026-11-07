package exports;

public class CsvReportJob extends ReportJob {
    @Override
    protected Exporter createExporter() {
        return new CsvExporter();
    }
}
