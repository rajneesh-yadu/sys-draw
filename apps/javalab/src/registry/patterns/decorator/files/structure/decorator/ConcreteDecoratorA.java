package decorator;

public class ConcreteDecoratorA extends Decorator {
    public ConcreteDecoratorA(Component inner) {
        super(inner);
    }

    @Override
    public String operation() {
        return "[" + inner.operation() + "]";
    }
}
