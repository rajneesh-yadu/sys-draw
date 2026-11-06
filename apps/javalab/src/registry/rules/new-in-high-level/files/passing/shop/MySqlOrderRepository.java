package shop;

public class MySqlOrderRepository implements OrderRepository {
    @Override
    public void save(String order) {
        System.out.println("INSERT " + order);
    }
}
