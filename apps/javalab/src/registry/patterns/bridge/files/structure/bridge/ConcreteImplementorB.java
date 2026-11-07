package bridge;

public class ConcreteImplementorB implements Implementor {
    @Override
    public String operationImpl(String what) {
        return "B:" + what;
    }
}
