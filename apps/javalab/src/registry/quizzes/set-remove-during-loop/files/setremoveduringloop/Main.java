package setremoveduringloop;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

public class Main {
    public static void main(String[] args) {
        Set<Integer> s = new HashSet<>(List.of(1, 2, 3, 4, 5, 6));
        s.removeIf(n -> n % 2 == 0);
        Set<Integer> other = Set.of(3, 5, 7);
        s.retainAll(other);
        System.out.println(s.size() + " " + s.contains(3) + " " + s.contains(7));
    }
}
