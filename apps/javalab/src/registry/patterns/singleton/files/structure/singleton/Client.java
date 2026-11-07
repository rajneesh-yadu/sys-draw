package singleton;

public class Client {
    public boolean sameInstance() {
        return Singleton.getInstance() == Singleton.getInstance();
    }
}
