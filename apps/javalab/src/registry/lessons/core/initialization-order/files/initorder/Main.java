package initorder;

public class Main {
    static void log(String step) {
        System.out.print(step + " ");
    }

    public static void main(String[] args) {
        new Child();
        System.out.println();
        new Child();
        System.out.println();
    }
}
