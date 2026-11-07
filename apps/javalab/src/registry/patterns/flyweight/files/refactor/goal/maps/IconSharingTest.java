package maps;

import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class IconSharingTest {
    @Test
    void aThousandMarkersShareTwoIcons() {
        int before = MarkerIcon.created();
        DeliveryMap map = new DeliveryMap();
        for (int i = 0; i < 1000; i++) map.add(i % 2 == 0 ? "rider" : "restaurant", i, i);
        int made = MarkerIcon.created() - before;
        assertTrue(made <= 2, "1000 markers created " + made + " icons: share one icon per kind");
    }
}
