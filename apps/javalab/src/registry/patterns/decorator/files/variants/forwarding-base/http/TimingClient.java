package http;

public class TimingClient extends ForwardingHttpClient {
    public TimingClient(HttpClient inner) {
        super(inner);
    }

    @Override
    public String post(String url, String body) {
        long start = System.nanoTime();
        String response = inner.post(url, body);
        return response + " in " + (System.nanoTime() - start) / 1_000_000 + "ms";
    }
}
