package methodrefkinds;

import java.util.List;
import java.util.function.BiFunction;
import java.util.function.Function;
import java.util.function.Supplier;
import java.util.ArrayList;

public class Main {
    public static void main(String[] args) {
        Function<String, Integer> parse = Integer::parseInt;
        Function<String, String> upper = String::toUpperCase;
        BiFunction<String, String, Boolean> starts = String::startsWith;
        Supplier<List<String>> fresh = ArrayList::new;
        System.out.println(parse.apply("41") + 1);
        System.out.println(upper.apply("ok") + " " + starts.apply("java", "ja") + " " + fresh.get().size());
    }
}
