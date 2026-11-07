package shop;

public class Payments {
    public String charge(String customer, long paise) {
        return "txn-" + customer + "-" + paise;
    }
}
