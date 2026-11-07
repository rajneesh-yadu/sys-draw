package alerts;

public class SlackOutageAlert extends Alert {
    @Override
    public String fire(String service) {
        return "slack #ops: " + "OUTAGE " + service + " - " + service + " is not responding";
    }
}
