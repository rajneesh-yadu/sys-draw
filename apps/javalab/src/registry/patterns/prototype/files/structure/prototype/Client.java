package prototype;

import java.util.List;

/** Makes new objects by copying a configured one instead of building from scratch. */
public class Client {
    private final ConcretePrototype template = new ConcretePrototype(List.of("a", "b"));

    public ConcretePrototype make() {
        return template.copy();
    }
}
