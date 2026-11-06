package config;

public enum IdGenerator {
    INSTANCE;

    private long next;

    public synchronized long nextId() {
        return ++next;
    }
}
