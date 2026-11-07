package streamnoterminal;

import java.util.stream.Stream;

public class Main {
    public static void main(String[] args) {
        Stream<String> s = Stream.of("a", "b").map(x -> {
            System.out.println("mapping " + x);
            return x.toUpperCase();
        });
        System.out.println("built");
        System.out.println(s.count());
    }
}
