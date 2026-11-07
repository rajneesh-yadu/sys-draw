package cloud;

public class InMemoryQueue implements MessageQueue {
    @Override
    public String publish(String event) {
        return "memory <- " + event;
    }
}
