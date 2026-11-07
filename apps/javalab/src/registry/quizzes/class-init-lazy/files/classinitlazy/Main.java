package classinitlazy;

class Heavy {
    static final int CONSTANT = 7;
    static int counter = 0;
    static { System.out.println("Heavy initialised"); }
}

public class Main {
    public static void main(String[] args) {
        System.out.println("start " + Heavy.CONSTANT);
        Heavy[] none = new Heavy[3];
        System.out.println("array " + none.length);
        System.out.println("counter " + Heavy.counter);
    }
}
