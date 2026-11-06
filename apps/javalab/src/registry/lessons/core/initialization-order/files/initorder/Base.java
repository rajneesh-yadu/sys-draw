package initorder;

public class Base {
    static {
        Main.log("Base-static");
    }

    {
        Main.log("Base-block");
    }

    Base() {
        Main.log("Base()");
    }
}
