package exports;

import java.util.List;

/** Turns report rows into one file format. */
public interface Exporter {
    String fileExtension();

    String export(List<String> rows);
}
