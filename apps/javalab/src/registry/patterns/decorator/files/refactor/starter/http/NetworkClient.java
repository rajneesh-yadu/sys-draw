package http;

/** Stands in for the real network: numbers each call it really makes. */
public class NetworkClient implements HttpClient {
    private int calls;

    @Override
    public String get(String url) {
        calls++;
        return "200 " + url + " #" + calls;
    }
}
