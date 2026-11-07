package maps;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class DeliveryMapTest {
    @Test
    void markersAreDrawnWhereTheyWereAdded() {
        DeliveryMap map = new DeliveryMap();
        map.add("restaurant", 2, 3);
        map.add("rider", 4, 4);
        map.add("restaurant", 8, 1);
        assertEquals("restaurant@2,3 rider@4,4 restaurant@8,1", map.render());
    }
}
