package adapter;

public class Client {
    private final Target target;

    public Client(Target target) {
        this.target = target;
    }

    public String run() {
        return target.request();
    }
}
