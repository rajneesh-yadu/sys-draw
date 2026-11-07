package http;

import java.util.HashMap;
import java.util.Map;

/** Caches any HttpClient. */
public class CachingClient implements HttpClient {
    private final HttpClient inner;
    private final Map<String, String> cache = new HashMap<>();

    public CachingClient(HttpClient inner) {
        this.inner = inner;
    }

    @Override
    public String get(String url) {
        String hit = cache.get(url);
        if (hit != null) return hit;
        String response = inner.get(url);
        cache.put(url, response);
        return response;
    }
}
