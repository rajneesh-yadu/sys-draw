package http;

/**
 * A forwarding base class (like Guava's Forwarding* types): forwards every method, so a concrete
 * decorator overrides only what it changes. Worth it when the interface has many methods.
 */
public abstract class ForwardingHttpClient implements HttpClient {
    protected final HttpClient inner;

    protected ForwardingHttpClient(HttpClient inner) {
        this.inner = inner;
    }

    @Override
    public String get(String url) {
        return inner.get(url);
    }

    @Override
    public String post(String url, String body) {
        return inner.post(url, body);
    }
}
