package shop;

class Payments {
    String charge(String customer, long paise) {
        return "txn-" + customer + "-" + paise;
    }
}
