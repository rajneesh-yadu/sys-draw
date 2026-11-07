package listofimmutable;

import java.util.ArrayList;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        List<String> base = new ArrayList<>(List.of("x"));
        List<String> copy = List.copyOf(base);
        base.add("y");
        try {
            copy.add("z");
        } catch (UnsupportedOperationException e) {
            System.out.println("immutable");
        }
        System.out.println(base + " " + copy);
    }
}
