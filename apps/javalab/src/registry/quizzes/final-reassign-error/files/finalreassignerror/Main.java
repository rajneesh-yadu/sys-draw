package finalreassignerror;

public class Main {
    static final int LIMIT = 3;

    public static void main(String[] args) {
        final int start;
        start = 1;
        int total = start + LIMIT;
        start = total;
        System.out.println(total);
    }
}
