package erasurerawheappollution;

import java.util.ArrayList;
import java.util.List;

public class Main {
    @SuppressWarnings({"unchecked", "rawtypes"})
    public static void main(String[] args) {
        List<String> names = new ArrayList<>();
        List raw = names;
        raw.add(42);
        System.out.println(names.size());
        try {
            String first = names.get(0);
            System.out.println(first);
        } catch (ClassCastException e) {
            System.out.println("ClassCastException");
        }
    }
}
