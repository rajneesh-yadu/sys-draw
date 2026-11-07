package equalssymmetrysubclass;

class Shape {
    final int size;
    Shape(int size) { this.size = size; }
    @Override public boolean equals(Object o) {
        return o instanceof Shape s && s.size == size;
    }
    @Override public int hashCode() { return size; }
}

class ColouredShape extends Shape {
    final String colour;
    ColouredShape(int size, String colour) { super(size); this.colour = colour; }
    @Override public boolean equals(Object o) {
        return o instanceof ColouredShape c && c.size == size && c.colour.equals(colour);
    }
}

public class Main {
    public static void main(String[] args) {
        Shape plain = new Shape(3);
        Shape red = new ColouredShape(3, "red");
        System.out.println(plain.equals(red));
        System.out.println(red.equals(plain));
    }
}
