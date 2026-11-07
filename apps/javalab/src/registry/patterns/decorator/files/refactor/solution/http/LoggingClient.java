package http;

import java.util.List;

/** Logs around any HttpClient. */
public class LoggingClient implements HttpClient {
    private final HttpClient inner;
    private final List<String> log;

    public LoggingClient(HttpClient inner, List<String> log) {
        this.inner = inner;
        this.log = log;
    }

    @Override
    public String get(String url) {
        log.add("GET " + url);
        return inner.get(url);
    }
}
