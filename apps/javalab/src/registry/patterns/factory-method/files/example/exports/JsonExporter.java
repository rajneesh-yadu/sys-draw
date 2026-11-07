package exports;

import java.util.List;

public class JsonExporter implements Exporter {
    @Override
    public String fileExtension() {
        return "json";
    }

    @Override
    public String export(List<String> rows) {
        StringBuilder out = new StringBuilder("[");
        for (String row : rows) {
            if (out.length() > 1) out.append(",");
            out.append('"').append(row).append('"');
        }
        return out.append("]").toString();
    }
}
