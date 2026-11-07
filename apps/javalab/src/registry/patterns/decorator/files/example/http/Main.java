package http;

import java.util.ArrayList;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        List<String> log = new ArrayList<>();
        HttpClient client = new LoggingClient(new RetryingClient(new FlakyNetwork(), 3), log);
        System.out.println(client.get("/orders/7"));
        System.out.println(log);
    }
}
