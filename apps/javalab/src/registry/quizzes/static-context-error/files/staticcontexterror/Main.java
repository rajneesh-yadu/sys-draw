package staticcontexterror;

public class Main {
    private int visits = 0;

    void visit() {
        visits++;
    }

    public static void main(String[] args) {
        Main page = new Main();
        page.visit();
        System.out.println(visits);
    }
}
