package equalsnotoverridden;

import java.util.ArrayList;
import java.util.List;

class Point {
    final int x, y;
    Point(int x, int y) { this.x = x; this.y = y; }
}

public class Main {
    public static void main(String[] args) {
        List<Point> points = new ArrayList<>();
        points.add(new Point(1, 2));
        System.out.println(points.contains(new Point(1, 2)));
        Point p = points.get(0);
        System.out.println(points.contains(p));
    }
}
