package factorymethod;

/** Owns the workflow; subclasses decide which Product it works with. */
public abstract class Creator {
    protected abstract Product createProduct();

    public String operation() {
        return "used " + createProduct().name();
    }
}
