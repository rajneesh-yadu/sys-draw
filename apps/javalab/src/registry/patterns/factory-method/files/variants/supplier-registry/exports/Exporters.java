package exports;

import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.function.Supplier;

/**
 * Factories as data: a map from format to a Supplier (a constructor reference). New formats are
 * registered, not coded into a switch, which keeps the factory closed for modification.
 */
public final class Exporters {
    public interface Exporter {
        String export(List<String> rows);
    }

    public static final class CsvExporter implements Exporter {
        @Override
        public String export(List<String> rows) {
            return String.join(" | ", rows);
        }
    }

    private final Map<String, Supplier<Exporter>> factories = new TreeMap<>();

    public Exporters register(String format, Supplier<Exporter> factory) {
        factories.put(format, factory);
        return this;
    }

    public Exporter create(String format) {
        Supplier<Exporter> factory = factories.get(format);
        if (factory == null) throw new IllegalArgumentException("unknown format " + format);
        return factory.get();
    }

    public static Exporters defaults() {
        return new Exporters().register("csv", CsvExporter::new);
    }
}
