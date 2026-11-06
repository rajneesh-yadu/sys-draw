package config;

public class Clock {
    private static Clock instance;

    private Clock() {}

    public static synchronized Clock getInstance() {
        if (instance == null) {
            instance = new Clock();
        }
        return instance;
    }
}
