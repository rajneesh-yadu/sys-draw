package dipnewinservice;

interface OrderRepository { void save(String order); }

class PostgresOrderRepository implements OrderRepository {
    public void save(String order) { System.out.println("INSERT " + order); }
}

class OrderService {
    private final OrderRepository repo = new PostgresOrderRepository();

    void place(String order) { repo.save(order); }
}

public class Main {
    public static void main(String[] args) {
        new OrderService().place("o-1");
    }
}
