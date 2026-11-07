package abstractfactory;

/** Only knows the interfaces, so it always gets a matching pair. */
public class Client {
    private final ProductA a;
    private final ProductB b;

    public Client(AbstractFactory factory) {
        a = factory.createProductA();
        b = factory.createProductB();
    }

    public String run() {
        return a.a() + "+" + b.b();
    }
}
