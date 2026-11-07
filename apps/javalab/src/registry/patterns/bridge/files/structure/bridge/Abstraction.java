package bridge;

/** Varies on its own axis; delegates the other axis to an Implementor. */
public abstract class Abstraction {
    protected final Implementor impl;

    protected Abstraction(Implementor impl) {
        this.impl = impl;
    }

    public abstract String operation();
}
