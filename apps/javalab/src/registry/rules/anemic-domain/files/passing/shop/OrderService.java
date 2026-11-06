package shop;

public class OrderService {
    public OrderDto pay(Order order, long amount) {
        order.pay(amount);
        OrderDto dto = new OrderDto();
        dto.setStatus(order.getStatus());
        dto.setTotal(amount);
        return dto;
    }
}
