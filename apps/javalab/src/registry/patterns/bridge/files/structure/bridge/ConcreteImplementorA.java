package bridge;

public class ConcreteImplementorA implements Implementor {
    @Override
    public String operationImpl(String what) {
        return "A:" + what;
    }
}
