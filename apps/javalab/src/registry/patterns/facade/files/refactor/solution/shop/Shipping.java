package shop;

public class Shipping {
    public String schedule(String sku, String address) {
        return "ship " + sku + " to " + address;
    }
}
