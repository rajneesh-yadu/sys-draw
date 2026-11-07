package invoices;

import java.util.HashMap;
import java.util.Map;

/** Prototype registry: configured templates, handed out as copies. */
public class TemplateCatalog {
    private final Map<String, Invoice> templates = new HashMap<>();

    public void register(String name, Invoice template) {
        templates.put(name, template);
    }

    public Invoice create(String name) {
        return templates.get(name).copy();
    }
}
