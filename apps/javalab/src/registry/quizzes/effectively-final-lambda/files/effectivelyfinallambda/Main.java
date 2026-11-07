package effectivelyfinallambda;

import java.util.List;

public class Main {
    public static void main(String[] args) {
        int bonus = 10;
        List<Integer> scores = List.of(1, 2, 3);
        bonus = 20;
        scores.forEach(s -> System.out.println(s + bonus));
    }
}
