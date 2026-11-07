package initfieldvsconstructor;

class Order {
    String status = "NEW";
    int items;

    Order() {
        System.out.println(status + " " + items);
        status = "OPEN";
    }

    Order(int items) {
        this();
        this.items = items;
    }
}

public class Main {
    public static void main(String[] args) {
        Order o = new Order(3);
        System.out.println(o.status + " " + o.items);
    }
}
