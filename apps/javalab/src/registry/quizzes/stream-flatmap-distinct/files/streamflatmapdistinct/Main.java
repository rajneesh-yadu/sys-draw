package streamflatmapdistinct;

import java.util.List;
import java.util.stream.Collectors;

public class Main {
    public static void main(String[] args) {
        List<List<String>> tags = List.of(List.of("java", "jvm"), List.of("jvm", "gc"), List.of());
        System.out.println(tags.stream()
                .flatMap(List::stream)
                .distinct()
                .sorted()
                .collect(Collectors.joining(",", "[", "]")));
    }
}
