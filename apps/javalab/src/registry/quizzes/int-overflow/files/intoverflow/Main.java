package intoverflow;

public class Main {
    public static void main(String[] args) {
        int max = Integer.MAX_VALUE;
        long wrong = max + 1;
        long right = max + 1L;
        System.out.println(wrong);
        System.out.println(right);
    }
}
