package shop;

public class Main {
    public static void main(String[] args) {
        OrderService service = new OrderService(new MySqlOrderRepository());
        service.place("book");
    }
}
