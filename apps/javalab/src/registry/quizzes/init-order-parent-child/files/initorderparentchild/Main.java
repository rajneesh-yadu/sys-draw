package initorderparentchild;

class Base {
    static { System.out.println("Base static"); }
    Base() { System.out.println("Base()"); }
}

class Derived extends Base {
    static { System.out.println("Derived static"); }
    Derived() { System.out.println("Derived()"); }
}

public class Main {
    public static void main(String[] args) {
        new Derived();
    }
}
