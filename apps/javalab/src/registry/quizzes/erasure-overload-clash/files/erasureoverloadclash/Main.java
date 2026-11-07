package erasureoverloadclash;

import java.util.List;

public class Main {
    static int total(List<Integer> amounts) { return amounts.size(); }
    static int total(List<String> labels) { return labels.size(); }

    public static void main(String[] args) {
        System.out.println(total(List.of(1, 2)));
    }
}
