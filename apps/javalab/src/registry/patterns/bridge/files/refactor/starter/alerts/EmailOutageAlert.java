package alerts;

public class EmailOutageAlert extends Alert {
    @Override
    public String fire(String service) {
        return "email oncall@shop.in: " + "OUTAGE " + service + " - " + service + " is not responding";
    }
}
