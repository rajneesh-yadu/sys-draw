package suppressedexception;

class Conn implements AutoCloseable {
    @Override public void close() { throw new IllegalStateException("close failed"); }
}

public class Main {
    public static void main(String[] args) {
        try (Conn c = new Conn()) {
            throw new RuntimeException("query failed");
        } catch (RuntimeException e) {
            System.out.println(e.getMessage());
            System.out.println(e.getSuppressed()[0].getMessage());
        }
    }
}
