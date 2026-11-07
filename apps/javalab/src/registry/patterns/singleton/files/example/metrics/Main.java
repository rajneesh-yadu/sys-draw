package metrics;

public class Main {
    public static void main(String[] args) {
        new Login().signIn("asha");
        new Checkout().pay("order-1");
        new Checkout().pay("order-2");
        MetricsRegistry metrics = MetricsRegistry.getInstance();
        System.out.println("logins=" + metrics.count("logins") + " payments=" + metrics.count("payments"));
        System.out.println(metrics == MetricsRegistry.getInstance());
    }
}
