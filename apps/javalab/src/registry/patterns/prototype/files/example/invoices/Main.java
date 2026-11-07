package invoices;

public class Main {
    public static void main(String[] args) {
        Invoice onboarding = new Invoice("INR");
        onboarding.add(new LineItem("setup-fee", 50000));
        TemplateCatalog catalog = new TemplateCatalog();
        catalog.register("onboarding", onboarding);

        Invoice acme = catalog.create("onboarding");
        acme.billTo("Acme");
        acme.add(new LineItem("seats-10", 120000));
        Invoice globex = catalog.create("onboarding");
        globex.billTo("Globex");

        System.out.println(acme.summary());
        System.out.println(globex.summary());
        System.out.println(onboarding.summary());
    }
}
