package shop;

class Shipping {
    String schedule(String sku, String address) {
        return "ship " + sku + " to " + address;
    }
}
