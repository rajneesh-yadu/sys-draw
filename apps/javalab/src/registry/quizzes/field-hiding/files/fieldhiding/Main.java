package fieldhiding;

class Base {
    String name = "base";
    String getName() { return name; }
}

class Sub extends Base {
    String name = "sub";
    @Override String getName() { return name; }
}

public class Main {
    public static void main(String[] args) {
        Base b = new Sub();
        System.out.println(b.name + " " + b.getName());
    }
}
