package stacklocalsrecursion;

public class Main {
    static int depth = 0;

    static int sum(int n) {
        depth++;
        if (n == 0) return 0;
        int rest = sum(n - 1);
        return n + rest;
    }

    public static void main(String[] args) {
        System.out.println(sum(4) + " in " + depth + " frames");
    }
}
