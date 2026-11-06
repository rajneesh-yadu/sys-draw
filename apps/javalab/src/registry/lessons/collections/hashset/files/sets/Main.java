package sets;

import java.util.HashSet;
import java.util.Set;

public class Main {
    public static void main(String[] args) {
        Set<String> tags = new HashSet<>();
        boolean first = tags.add("java");
        boolean again = tags.add("java");
        tags.add("jvm");

        Set<Point> points = new HashSet<>();
        points.add(new Point(1, 2));
        boolean found = points.contains(new Point(1, 2));

        Set<Pixel> pixels = new HashSet<>();
        pixels.add(new Pixel(1, 2));
        boolean lost = pixels.contains(new Pixel(1, 2));

        System.out.println(first + " " + again + " " + tags.size());
        System.out.println(found + " " + lost);
    }
}
