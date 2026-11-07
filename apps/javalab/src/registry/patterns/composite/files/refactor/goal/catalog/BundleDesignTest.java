package catalog;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.fail;

import java.lang.reflect.Field;
import java.lang.reflect.ParameterizedType;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class BundleDesignTest {
    private static Class<?> priceItem() {
        try {
            return Class.forName("catalog.PriceItem");
        } catch (ClassNotFoundException e) {
            return fail("add the catalog.PriceItem interface");
        }
    }

    @Test
    void productsAndBundlesShareOneInterface() {
        Class<?> item = priceItem();
        assertTrue(item.isInterface(), "PriceItem is an interface");
        assertTrue(item.isAssignableFrom(Product.class), "Product implements PriceItem");
        assertTrue(item.isAssignableFrom(Bundle.class), "Bundle implements PriceItem");
    }

    @Test
    void aBundleHoldsOneListOfItems() {
        List<Object> elementTypes = new ArrayList<>();
        for (Field f : Bundle.class.getDeclaredFields()) {
            if (f.getGenericType() instanceof ParameterizedType p && List.class.isAssignableFrom(f.getType())) {
                elementTypes.add(p.getActualTypeArguments()[0]);
            }
        }
        assertEquals(List.of(priceItem()), elementTypes, "one List<PriceItem> instead of a list per kind");
    }
}
