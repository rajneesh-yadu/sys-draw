package cloud;

public class SqsQueue implements MessageQueue {
    @Override
    public String publish(String event) {
        return "sqs <- " + event;
    }
}
