package decorator;

public class ConcreteComponent implements Component {
    @Override
    public String operation() {
        return "core";
    }
}
