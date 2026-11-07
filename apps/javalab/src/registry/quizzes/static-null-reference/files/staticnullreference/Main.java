package staticnullreference;

class Config {
    static String env() { return "prod"; }
}

public class Main {
    public static void main(String[] args) {
        Config config = null;
        System.out.println(config.env());
    }
}
