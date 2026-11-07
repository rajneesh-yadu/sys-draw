package catalog;

import java.util.List;

/**
 * Java 21: the tree as a sealed interface of records, priced by a pattern-matching switch. The
 * compiler checks the switch covers every kind. Adding an operation is easy; adding a kind
 * means updating every switch (the reverse of the classic version).
 */
public sealed interface PriceItem permits PriceItem.Product, PriceItem.Bundle {
    record Product(String name, long price) implements PriceItem {}

    record Bundle(String name, int discountPercent, List<PriceItem> items) implements PriceItem {}

    static long price(PriceItem item) {
        return switch (item) {
            case Product p -> p.price();
            case Bundle b -> {
                long sum = 0;
                for (PriceItem child : b.items()) sum += price(child);
                yield sum * (100 - b.discountPercent()) / 100;
            }
        };
    }
}
