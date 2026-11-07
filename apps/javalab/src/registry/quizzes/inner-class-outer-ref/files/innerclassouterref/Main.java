package innerclassouterref;

public class Main {
    private int count = 0;

    class Clicker {
        void click() { count++; }
    }

    static class Standalone {
        int count = 100;
    }

    public static void main(String[] args) {
        Main page = new Main();
        Main.Clicker c1 = page.new Clicker();
        Main.Clicker c2 = page.new Clicker();
        c1.click();
        c2.click();
        System.out.println(page.count + " " + new Standalone().count);
    }
}
