package catalog;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class BundleTest {
    @Test
    void aBundleDiscountsItsProducts() {
        Bundle desk = new Bundle("Desk kit", 10).addProduct(new Product("Keyboard", 3000)).addProduct(new Product("Mouse", 1000));
        assertEquals(3600, desk.price());
    }

    @Test
    void bundlesNest() {
        Bundle desk = new Bundle("Desk kit", 10).addProduct(new Product("Keyboard", 3000)).addProduct(new Product("Mouse", 1000));
        Bundle office = new Bundle("Office setup", 5).addBundle(desk).addProduct(new Product("Monitor", 12000));
        assertEquals(14820, office.price());
    }
}
