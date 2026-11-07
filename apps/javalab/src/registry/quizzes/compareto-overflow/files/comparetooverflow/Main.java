package comparetooverflow;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        Comparator<Integer> byValue = (a, b) -> a - b;
        List<Integer> values = new ArrayList<>(List.of(Integer.MAX_VALUE, -10, 0));
        values.sort(byValue);
        System.out.println(values);
    }
}
