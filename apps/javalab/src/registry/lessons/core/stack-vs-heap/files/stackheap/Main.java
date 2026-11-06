package stackheap;

public class Main {
    static Order makeOrder(String item, int qty) {
        int total = qty * 3;
        Order draft = new Order("draft", 0);
        Order order = new Order(item, total);
        return order;
    }

    public static void main(String[] args) {
        Order order = makeOrder("tea", 2);
        System.out.println(order.item + " " + order.total);
    }
}
