package birds;

public class Penguin extends Bird {
    @Override
    public void fly() {
        throw new UnsupportedOperationException("penguins can't fly");
    }
}
