package http;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class ClientsTest {
    @Test
    void theSecondCallIsServedFromTheCacheAndBothAreLogged() {
        List<String> log = new ArrayList<>();
        HttpClient client = Clients.cachedAndLogged(log);
        assertEquals("200 /orders/7 #1", client.get("/orders/7"));
        assertEquals("200 /orders/7 #1", client.get("/orders/7"));
        assertEquals("200 /orders/8 #2", client.get("/orders/8"));
        assertEquals(List.of("GET /orders/7", "GET /orders/7", "GET /orders/8"), log);
    }
}
