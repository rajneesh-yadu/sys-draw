package tomapduplicate;

import java.util.List;
import java.util.stream.Collectors;

public class Main {
    public static void main(String[] args) {
        List<String> words = List.of("apple", "avocado", "banana");
        try {
            System.out.println(words.stream()
                    .collect(Collectors.toMap(w -> w.charAt(0), String::length)));
        } catch (IllegalStateException e) {
            System.out.println("duplicate key");
        }
        System.out.println(words.stream()
                .collect(Collectors.toMap(w -> w.charAt(0), String::length, Integer::max)));
    }
}
