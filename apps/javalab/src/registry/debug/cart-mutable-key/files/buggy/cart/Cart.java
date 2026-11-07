package cart;

import java.util.HashSet;
import java.util.Optional;
import java.util.Set;

/** A shopping cart: one line per product. */
public final class Cart {
    private final Set<LineItem> lines = new HashSet<>();

    public void add(String sku) {
        Optional<LineItem> line = find(sku);
        if (line.isPresent()) {
            line.get().addOne();
        } else {
            lines.add(new LineItem(sku, 1));
        }
    }

    public void remove(String sku) {
        find(sku).ifPresent(lines::remove);
    }

    public int quantityOf(String sku) {
        return find(sku).map(LineItem::quantity).orElse(0);
    }

    public int lineCount() {
        return lines.size();
    }

    private Optional<LineItem> find(String sku) {
        return lines.stream().filter(l -> l.sku().equals(sku)).findFirst();
    }
}
