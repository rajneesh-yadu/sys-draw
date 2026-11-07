package shop;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.Optional;
import org.junit.jupiter.api.Test;

class CatalogueTest {

    @Test
    void findsAPriceByAnEqualSku() {
        Catalogue c = new Catalogue();
        c.add(new Sku("A-100"), 999);
        assertEquals(Optional.of(999L), c.priceOf(new Sku("A-100")));
    }

    @Test
    void featuringTheSameSkuTwiceKeepsOneEntry() {
        Catalogue c = new Catalogue();
        c.feature(new Sku("B-7"));
        c.feature(new Sku("B-7"));
        assertEquals(1, c.featuredCount());
    }
}
