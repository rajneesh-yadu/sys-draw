package pecscopy;

import java.util.ArrayList;
import java.util.List;

public class Main {
    static <T> void copy(List<? super T> dest, List<? extends T> src) {
        for (T t : src) dest.add(t);
    }

    public static void main(String[] args) {
        List<Number> numbers = new ArrayList<>();
        copy(numbers, List.of(1, 2));
        copy(numbers, List.of(2.5));
        System.out.println(numbers);
    }
}
