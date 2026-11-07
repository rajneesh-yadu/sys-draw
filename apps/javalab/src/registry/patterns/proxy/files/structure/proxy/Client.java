package proxy;

public class Client {
    public String run(Subject subject) {
        return subject.request();
    }
}
