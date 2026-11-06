package shop;

public class OrderService {
    private final MySqlOrderRepository repository = new MySqlOrderRepository();

    public void place(String order) {
        repository.save(order);
        new SmtpMailer().send("shop@example.com", "new order " + order);
    }
}
