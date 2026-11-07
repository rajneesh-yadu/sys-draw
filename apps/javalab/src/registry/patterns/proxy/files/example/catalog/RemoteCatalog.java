package catalog;

/** The real subject: every lookup is a slow network call (counted here). */
public class RemoteCatalog implements ProductCatalog {
    private int calls;

    @Override
    public String find(String sku) {
        calls++;
        return sku + ": desk lamp";
    }

    public int calls() {
        return calls;
    }
}
