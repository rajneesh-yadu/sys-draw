package exports;

import java.util.List;

/**
 * A static factory method (Effective Java item 1): one named method picks the implementation, so
 * callers never write `new CsvExporter()`. Simpler than GoF Factory Method, but adding a format
 * edits this switch.
 */
public interface Exporter {
    String export(List<String> rows);

    static Exporter of(String format) {
        return switch (format) {
            case "csv" -> rows -> String.join(" | ", rows);
            case "tsv" -> rows -> String.join("\t", rows);
            default -> throw new IllegalArgumentException("unknown format " + format);
        };
    }
}
