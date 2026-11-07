package completablefuturechain;

import java.util.concurrent.CompletableFuture;

public class Main {
    public static void main(String[] args) {
        String result = CompletableFuture.supplyAsync(() -> 20)
                .thenApply(n -> n * 2)
                .thenCombine(CompletableFuture.supplyAsync(() -> 2), Integer::sum)
                .thenApply(n -> "total " + n)
                .join();
        System.out.println(result);
    }
}
