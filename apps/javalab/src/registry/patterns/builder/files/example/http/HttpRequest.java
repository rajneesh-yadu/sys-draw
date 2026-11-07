package http;

import java.util.LinkedHashMap;
import java.util.Map;

/** Immutable once built; the Builder collects optional parts and validates them. */
public final class HttpRequest {
    private final String method;
    private final String url;
    private final Map<String, String> headers;
    private final int timeoutMs;

    private HttpRequest(Builder b) {
        method = b.method;
        url = b.url;
        headers = new LinkedHashMap<>(b.headers);
        timeoutMs = b.timeoutMs;
    }

    public static Builder get(String url) {
        return new Builder("GET", url);
    }

    public static Builder post(String url) {
        return new Builder("POST", url);
    }

    public String describe() {
        return method + " " + url + " " + headers + " timeout=" + timeoutMs + "ms";
    }

    public static final class Builder {
        private final String method;
        private final String url;
        private final Map<String, String> headers = new LinkedHashMap<>();
        private int timeoutMs = 5000;

        private Builder(String method, String url) {
            this.method = method;
            this.url = url;
        }

        public Builder header(String name, String value) {
            headers.put(name, value);
            return this;
        }

        public Builder timeoutMs(int ms) {
            if (ms <= 0) throw new IllegalArgumentException("timeout must be positive");
            timeoutMs = ms;
            return this;
        }

        public HttpRequest build() {
            if (url.isBlank()) throw new IllegalStateException("url is required");
            return new HttpRequest(this);
        }
    }
}
