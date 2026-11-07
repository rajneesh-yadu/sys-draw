package treemapcomparatordedupe;

import java.util.Comparator;
import java.util.TreeSet;

public class Main {
    public static void main(String[] args) {
        TreeSet<String> byLength = new TreeSet<>(Comparator.comparingInt(String::length));
        byLength.add("pear");
        byLength.add("plum");
        byLength.add("fig");
        System.out.println(byLength);
    }
}
