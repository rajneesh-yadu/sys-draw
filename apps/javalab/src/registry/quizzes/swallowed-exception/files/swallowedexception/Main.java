package swallowedexception;

public class Main {
    static int parsePort(String s) {
        try {
            return Integer.parseInt(s);
        } catch (Exception e) {
            return 0;
        }
    }

    public static void main(String[] args) {
        System.out.println(parsePort("8080"));
        System.out.println(parsePort("80a"));
        System.out.println(parsePort(null));
    }
}
