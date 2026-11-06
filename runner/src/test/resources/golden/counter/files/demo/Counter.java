package demo;

public class Counter {
    static int created = 0;

    private final String name;
    private int count;

    public Counter(String name) {
        this.name = name;
        created++;
    }

    public void increment() {
        count++;
    }

    public String getName() {
        return name;
    }

    public int getCount() {
        return count;
    }
}
