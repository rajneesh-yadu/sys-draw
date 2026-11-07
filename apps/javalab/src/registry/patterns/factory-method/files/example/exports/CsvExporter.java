package exports;

import java.util.List;

public class CsvExporter implements Exporter {
    @Override
    public String fileExtension() {
        return "csv";
    }

    @Override
    public String export(List<String> rows) {
        return String.join(" | ", rows);
    }
}
