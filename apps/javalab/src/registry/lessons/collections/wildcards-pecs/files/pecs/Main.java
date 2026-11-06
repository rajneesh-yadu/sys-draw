package pecs;

import java.util.ArrayList;
import java.util.List;

public class Main {
    /** Producer: we only read Numbers out, so any List of a Number subtype will do. */
    static double total(List<? extends Number> amounts) {
        double sum = 0;
        for (Number n : amounts) {
            sum += n.doubleValue();
        }
        return sum;
    }

    /** Consumer: we only put Integers in, so a List of Integer or any supertype will do. */
    static void fill(List<? super Integer> out, int count) {
        for (int i = 1; i <= count; i++) {
            out.add(i);
        }
    }

    static <T> void copy(List<? super T> dst, List<? extends T> src) {
        for (T t : src) {
            dst.add(t);
        }
    }

    public static void main(String[] args) {
        List<Integer> ints = new ArrayList<>();
        fill(ints, 3);
        List<Double> prices = new ArrayList<>();
        prices.add(2.5);
        prices.add(4.0);

        List<Number> all = new ArrayList<>();
        copy(all, ints);
        copy(all, prices);
        List<Object> objects = new ArrayList<>();
        fill(objects, 2);

        System.out.println(total(ints) + " " + total(prices));
        System.out.println(all + " " + objects);
    }
}
