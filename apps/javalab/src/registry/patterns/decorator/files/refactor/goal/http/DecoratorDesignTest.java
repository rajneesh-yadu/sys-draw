package http;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.fail;

import java.util.List;
import org.junit.jupiter.api.Test;

class DecoratorDesignTest {
    private static Class<?> type(String name) {
        try {
            return Class.forName("http." + name);
        } catch (ClassNotFoundException e) {
            return fail("add http." + name);
        }
    }

    @Test
    void cachingWrapsAnyClient() {
        Class<?> caching = type("CachingClient");
        assertEquals(Object.class, caching.getSuperclass(), "CachingClient should wrap, not extend, NetworkClient");
        assertDoesNotThrow(() -> caching.getConstructor(HttpClient.class), "add CachingClient(HttpClient inner)");
    }

    @Test
    void loggingWrapsAnyClient() {
        Class<?> logging = type("LoggingClient");
        assertEquals(Object.class, logging.getSuperclass(), "LoggingClient implements HttpClient directly");
        assertDoesNotThrow(() -> logging.getConstructor(HttpClient.class, List.class), "add LoggingClient(HttpClient inner, List<String> log)");
    }

    @Test
    void noSubclassPerCombination() {
        assertThrows(ClassNotFoundException.class, () -> Class.forName("http.LoggingCachingClient"), "remove LoggingCachingClient");
    }
}
