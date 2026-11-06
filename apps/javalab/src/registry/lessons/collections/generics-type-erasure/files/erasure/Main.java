package erasure;

import java.util.ArrayList;
import java.util.List;

public class Main {
    @SuppressWarnings({"rawtypes", "unchecked"})
    public static void main(String[] args) {
        List<String> names = new ArrayList<>();
        names.add("asha");
        List<Integer> scores = new ArrayList<>();
        scores.add(42);
        System.out.println(names.getClass() == scores.getClass());

        Box<String> parcel = new Box<>("books");
        String label = parcel.get();

        List raw = names;
        raw.add(7);
        Object second = names.get(1);
        System.out.println(label + " " + second.getClass().getSimpleName());
        try {
            String broken = names.get(1);
            System.out.println(broken);
        } catch (ClassCastException e) {
            System.out.println("ClassCastException");
        }
    }
}
