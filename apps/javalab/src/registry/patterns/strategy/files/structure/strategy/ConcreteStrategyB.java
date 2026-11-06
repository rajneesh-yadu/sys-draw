package strategy;

public class ConcreteStrategyB implements Strategy {
    @Override
    public int execute(int input) {
        return input + 10;
    }
}
