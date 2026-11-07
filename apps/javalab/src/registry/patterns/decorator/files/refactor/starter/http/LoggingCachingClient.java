package http;

import java.util.List;

/** One more subclass for each combination of features. */
public class LoggingCachingClient extends CachingClient {
    private final List<String> log;

    public LoggingCachingClient(List<String> log) {
        this.log = log;
    }

    @Override
    public String get(String url) {
        log.add("GET " + url);
        return super.get(url);
    }
}
