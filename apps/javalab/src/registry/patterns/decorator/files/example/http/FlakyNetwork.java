package http;

import java.util.HashSet;
import java.util.Set;

/** Stands in for the network: the first call to each URL times out, the next one answers. */
public class FlakyNetwork implements HttpClient {
    private final Set<String> seen = new HashSet<>();

    @Override
    public String get(String url) {
        if (seen.add(url)) throw new IllegalStateException("timeout " + url);
        return "200 " + url;
    }
}
