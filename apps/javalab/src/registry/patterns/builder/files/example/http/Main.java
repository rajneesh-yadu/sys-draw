package http;

public class Main {
    public static void main(String[] args) {
        HttpRequest health = HttpRequest.get("/health").build();
        HttpRequest order = HttpRequest.post("/orders")
                .header("Idempotency-Key", "k-42")
                .header("Content-Type", "application/json")
                .timeoutMs(2000)
                .build();
        System.out.println(health.describe());
        System.out.println(order.describe());
    }
}
