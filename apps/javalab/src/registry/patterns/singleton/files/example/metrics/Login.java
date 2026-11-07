package metrics;

public class Login {
    public void signIn(String user) {
        MetricsRegistry.getInstance().increment("logins");
    }
}
