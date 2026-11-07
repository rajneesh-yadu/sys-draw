package exports;

import java.util.List;

/** The creator: runs a report the same way every time; subclasses pick the Exporter. */
public abstract class ReportJob {
    protected abstract Exporter createExporter();

    public String run(String report, List<String> rows) {
        Exporter exporter = createExporter();
        return report + "." + exporter.fileExtension() + " -> " + exporter.export(rows);
    }
}
