package config;

public class Registry {
    private static volatile Registry instance;

    private Registry() {}

    public static Registry get() {
        if (instance == null) {
            synchronized (Registry.class) {
                if (instance == null) {
                    instance = new Registry();
                }
            }
        }
        return instance;
    }
}
