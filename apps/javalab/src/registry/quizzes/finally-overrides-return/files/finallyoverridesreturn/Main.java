package finallyoverridesreturn;

public class Main {
    @SuppressWarnings("finally")
    static int pick() {
        try {
            return 1;
        } finally {
            return 2;
        }
    }

    public static void main(String[] args) {
        System.out.println(pick());
    }
}
