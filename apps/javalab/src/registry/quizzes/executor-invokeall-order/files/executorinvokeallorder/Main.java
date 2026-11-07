package executorinvokeallorder;

import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

public class Main {
    public static void main(String[] args) throws Exception {
        try (ExecutorService pool = Executors.newFixedThreadPool(3)) {
            List<Callable<String>> tasks = List.of(
                    () -> { Thread.sleep(30); return "slow"; },
                    () -> "fast",
                    () -> { Thread.sleep(10); return "mid"; });
            StringBuilder sb = new StringBuilder();
            for (Future<String> f : pool.invokeAll(tasks)) sb.append(f.get()).append(' ');
            System.out.println(sb.toString().trim());
        }
    }
}
