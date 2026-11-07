package scopeshadowfield;

public class Main {
    int count = 1;

    void bump(int count) {
        count++;
        this.count += count;
    }

    public static void main(String[] args) {
        Main m = new Main();
        m.bump(5);
        System.out.println(m.count);
    }
}
