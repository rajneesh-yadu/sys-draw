package passbyvalue;

public class Main {
    static void move(Point p) {
        p.x = 5;
    }

    static void reassign(Point p) {
        p = new Point(9, 9);
    }

    public static void main(String[] args) {
        Point a = new Point(1, 2);
        move(a);
        reassign(a);
        System.out.println(a.x + "," + a.y);
    }
}
