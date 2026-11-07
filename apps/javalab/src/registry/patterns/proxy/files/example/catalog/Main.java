package catalog;

public class Main {
    public static void main(String[] args) {
        RemoteCatalog remote = new RemoteCatalog();
        ProductCatalog catalog = new CachingCatalogProxy(remote);
        System.out.println(catalog.find("sku-7"));
        System.out.println(catalog.find("sku-7"));
        System.out.println(catalog.find("sku-9"));
        System.out.println("remote calls = " + remote.calls());
    }
}
