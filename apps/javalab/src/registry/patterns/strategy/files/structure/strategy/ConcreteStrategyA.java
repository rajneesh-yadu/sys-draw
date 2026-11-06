package strategy;

public class ConcreteStrategyA implements Strategy {
    @Override
    public int execute(int input) {
        return input * 2;
    }
}
