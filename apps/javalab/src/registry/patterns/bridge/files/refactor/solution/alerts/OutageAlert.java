package alerts;

public class OutageAlert extends Alert {
    public OutageAlert(Channel channel) {
        super(channel);
    }

    @Override
    public String fire(String service) {
        return channel.send("OUTAGE " + service, service + " is not responding");
    }
}
