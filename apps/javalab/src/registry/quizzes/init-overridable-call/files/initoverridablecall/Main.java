package initoverridablecall;

class Widget {
    Widget() { render(); }
    void render() { System.out.println("widget"); }
}

class Label extends Widget {
    private String text = "hello";
    @Override void render() { System.out.println("label " + text); }
}

public class Main {
    public static void main(String[] args) {
        new Label().render();
    }
}
