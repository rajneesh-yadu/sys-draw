package passbyvaluereassign;

class Box {
    int value;
    Box(int value) { this.value = value; }
}

public class Main {
    static void change(Box box, int n) {
        box.value = 10;
        box = new Box(20);
        box.value = 30;
        n = 40;
    }

    public static void main(String[] args) {
        Box b = new Box(1);
        int n = 2;
        change(b, n);
        System.out.println(b.value + " " + n);
    }
}
