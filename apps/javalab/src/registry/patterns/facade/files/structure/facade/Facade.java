package facade;

/** A simple entry point over several subsystem classes. */
public class Facade {
    private final SubsystemA a;
    private final SubsystemB b;

    public Facade(SubsystemA a, SubsystemB b) {
        this.a = a;
        this.b = b;
    }

    public String doIt() {
        return b.b(a.a());
    }
}
