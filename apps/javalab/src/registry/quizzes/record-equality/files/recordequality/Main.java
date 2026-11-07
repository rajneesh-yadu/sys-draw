package recordequality;

record Point(int x, int y) {
    Point {
        if (x < 0 || y < 0) throw new IllegalArgumentException("negative");
    }
    Point withX(int nx) { return new Point(nx, y); }
}

public class Main {
    public static void main(String[] args) {
        Point a = new Point(1, 2);
        Point b = a.withX(1);
        System.out.println(a.equals(b) + " " + (a == b) + " " + a);
    }
}
