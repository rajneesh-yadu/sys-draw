package privatenotoverridden;

class Parent {
    private String id() { return "parent"; }
    String show() { return id(); }
}

class Child extends Parent {
    String id() { return "child"; }
}

public class Main {
    public static void main(String[] args) {
        System.out.println(new Child().show());
    }
}
