package http;

import java.util.HashMap;
import java.util.Map;

/** Caching by inheritance: it can only ever cache a NetworkClient. */
public class CachingClient extends NetworkClient {
    private final Map<String, String> cache = new HashMap<>();

    @Override
    public String get(String url) {
        String hit = cache.get(url);
        if (hit != null) return hit;
        String response = super.get(url);
        cache.put(url, response);
        return response;
    }
}
