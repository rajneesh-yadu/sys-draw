package initorderstaticinstance;

class Engine {
    static { System.out.println("static block"); }
    { System.out.println("instance block"); }
    Engine() { System.out.println("constructor"); }
}

public class Main {
    public static void main(String[] args) {
        new Engine();
        new Engine();
    }
}
