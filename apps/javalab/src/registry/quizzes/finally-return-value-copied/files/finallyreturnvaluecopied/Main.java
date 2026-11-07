package finallyreturnvaluecopied;

public class Main {
    static int count() {
        int x = 1;
        try {
            return x;
        } finally {
            x = 99;
        }
    }

    public static void main(String[] args) {
        System.out.println(count());
    }
}
