package shop;

public class OrderService {
    private final OrderRepository repository;

    public OrderService(OrderRepository repository) {
        this.repository = repository;
    }

    public Receipt place(String order) {
        repository.save(order);
        return new Receipt(order);
    }
}
