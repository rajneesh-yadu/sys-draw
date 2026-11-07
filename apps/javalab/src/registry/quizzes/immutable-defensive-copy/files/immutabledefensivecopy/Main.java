package immutabledefensivecopy;

import java.util.ArrayList;
import java.util.List;

final class Order {
    private final List<String> lines;
    Order(List<String> lines) { this.lines = List.copyOf(lines); }
    List<String> lines() { return lines; }
}

public class Main {
    public static void main(String[] args) {
        List<String> input = new ArrayList<>(List.of("tea"));
        Order o = new Order(input);
        input.add("cake");
        System.out.println(o.lines());
    }
}
