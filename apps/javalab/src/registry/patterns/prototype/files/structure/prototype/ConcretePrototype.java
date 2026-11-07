package prototype;

import java.util.ArrayList;
import java.util.List;

public class ConcretePrototype implements Prototype<ConcretePrototype> {
    private final List<String> parts;

    public ConcretePrototype(List<String> parts) {
        this.parts = new ArrayList<>(parts);
    }

    /** Copy constructor: a deep copy of the mutable state. */
    private ConcretePrototype(ConcretePrototype other) {
        this(other.parts);
    }

    @Override
    public ConcretePrototype copy() {
        return new ConcretePrototype(this);
    }
}
