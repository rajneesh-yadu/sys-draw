package abstracttemplate;

abstract class Report {
    final String render() { return header() + "|" + body() + "|end"; }
    String header() { return "REPORT"; }
    abstract String body();
}

class SalesReport extends Report {
    @Override String body() { return "sales=42"; }
    @Override String header() { return "SALES"; }
}

public class Main {
    public static void main(String[] args) {
        Report r = new SalesReport();
        System.out.println(r.render());
    }
}
