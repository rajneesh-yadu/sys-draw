package cart;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class CartTest {

    @Test
    void addingTwiceCountsTwo() {
        Cart cart = new Cart();
        cart.add("book");
        cart.add("book");
        assertEquals(2, cart.quantityOf("book"));
        assertEquals(1, cart.lineCount());
    }

    @Test
    void removesAnItemAddedTwice() {
        Cart cart = new Cart();
        cart.add("book");
        cart.add("book");
        cart.add("pen");
        cart.remove("book");
        assertEquals(0, cart.quantityOf("book"));
        assertEquals(1, cart.lineCount());
    }
}
