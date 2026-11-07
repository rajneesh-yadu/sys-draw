package passbyvaluelistclear;

import java.util.ArrayList;
import java.util.List;

public class Main {
    static void reset(List<String> items) {
        items.clear();
        items = new ArrayList<>(List.of("fresh"));
    }

    public static void main(String[] args) {
        List<String> cart = new ArrayList<>(List.of("tea", "milk"));
        reset(cart);
        System.out.println(cart.size() + " " + cart);
    }
}
