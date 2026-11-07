package http;

/** Adds retries around any HttpClient. */
public class RetryingClient implements HttpClient {
    private final HttpClient inner;
    private final int attempts;

    public RetryingClient(HttpClient inner, int attempts) {
        this.inner = inner;
        this.attempts = attempts;
    }

    @Override
    public String get(String url) {
        IllegalStateException last = null;
        for (int i = 1; i <= attempts; i++) {
            try {
                return inner.get(url);
            } catch (IllegalStateException e) {
                last = e;
            }
        }
        throw last;
    }
}
