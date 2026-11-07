package streamlazy;

import java.util.List;

public class Main {
    public static void main(String[] args) {
        List<String> names = List.of("ana", "bob", "cy", "dee");
        String first = names.stream()
                .peek(n -> System.out.print("see " + n + "; "))
                .filter(n -> n.length() == 2)
                .findFirst()
                .orElse("none");
        System.out.println(first);
    }
}
