package http;

import java.util.List;
import java.util.function.UnaryOperator;

/**
 * Decorators as functions from client to client: compose them with andThen, keep the order in
 * one place, and add new ones without new classes.
 */
public final class Decorators {
    private Decorators() {}

    public static UnaryOperator<HttpClient> logging(List<String> log) {
        return inner -> url -> {
            log.add("GET " + url);
            return inner.get(url);
        };
    }

    public static UnaryOperator<HttpClient> withHeader(String header) {
        return inner -> url -> inner.get(url) + " [" + header + "]";
    }

    public static HttpClient decorate(HttpClient base, List<String> log) {
        return withHeader("trace-id").andThen(logging(log)).apply(base);
    }
}
