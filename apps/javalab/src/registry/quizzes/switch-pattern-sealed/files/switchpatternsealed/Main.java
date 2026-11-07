package switchpatternsealed;

sealed interface Shape permits Circle, Square, Rect {}
record Circle(double r) implements Shape {}
record Square(double side) implements Shape {}
record Rect(double w, double h) implements Shape {}

public class Main {
    static String describe(Shape s) {
        return switch (s) {
            case Circle c when c.r() == 0 -> "dot";
            case Circle c -> "circle";
            case Square sq -> "square " + sq.side();
            case Rect(double w, double h) when w == h -> "square-ish rect";
            case Rect r -> "rect";
        };
    }

    public static void main(String[] args) {
        System.out.println(describe(new Circle(0)) + ", " + describe(new Rect(2, 2)) + ", " + describe(new Square(3)));
    }
}
