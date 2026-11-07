package http;

import java.util.List;

public final class Clients {
    private Clients() {}

    public static HttpClient cachedAndLogged(List<String> log) {
        return new LoggingClient(new CachingClient(new NetworkClient()), log);
    }
}
