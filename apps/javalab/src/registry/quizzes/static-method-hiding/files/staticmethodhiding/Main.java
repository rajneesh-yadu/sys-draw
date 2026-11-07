package staticmethodhiding;

class Parent {
    static String kind() { return "parent"; }
    String name() { return "parent"; }
}

class Child extends Parent {
    static String kind() { return "child"; }
    @Override String name() { return "child"; }
}

public class Main {
    public static void main(String[] args) {
        Parent p = new Child();
        System.out.println(p.kind() + " " + p.name());
    }
}
