package initorder;

public class Child extends Base {
    static {
        Main.log("Child-static");
    }

    private final int size = initSize();

    Child() {
        super();
        Main.log("Child()");
    }

    private int initSize() {
        Main.log("Child-field");
        return 1;
    }
}
