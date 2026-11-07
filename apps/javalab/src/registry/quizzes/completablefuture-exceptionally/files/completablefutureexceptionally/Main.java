package completablefutureexceptionally;

import java.util.concurrent.CompletableFuture;

public class Main {
    public static void main(String[] args) {
        String price = CompletableFuture.supplyAsync(() -> {
                    if (true) throw new IllegalStateException("pricing down");
                    return "10.00";
                })
                .thenApply(p -> "EUR " + p)
                .exceptionally(e -> "fallback (" + e.getCause().getMessage() + ")")
                .join();
        System.out.println(price);
    }
}
