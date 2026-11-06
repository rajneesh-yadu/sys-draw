package garage;

public class Car extends Vehicle {
    private final Engine engine = new Engine();

    @Override
    public int wheels() {
        return 4;
    }

    public void start() {
        engine.start();
    }
}
