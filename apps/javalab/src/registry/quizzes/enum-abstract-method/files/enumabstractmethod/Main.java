package enumabstractmethod;

enum Op {
    ADD { int apply(int a, int b) { return a + b; } },
    MUL { int apply(int a, int b) { return a * b; } };

    abstract int apply(int a, int b);
}

public class Main {
    public static void main(String[] args) {
        int acc = 1;
        for (Op op : Op.values()) acc = op.apply(acc, 3);
        System.out.println(acc + " " + Op.valueOf("MUL").ordinal());
    }
}
