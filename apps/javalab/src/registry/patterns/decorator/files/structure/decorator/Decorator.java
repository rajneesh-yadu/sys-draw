package decorator;

/** Is a Component and wraps one; forwards by default. */
public abstract class Decorator implements Component {
    protected final Component inner;

    protected Decorator(Component inner) {
        this.inner = inner;
    }

    @Override
    public String operation() {
        return inner.operation();
    }
}
