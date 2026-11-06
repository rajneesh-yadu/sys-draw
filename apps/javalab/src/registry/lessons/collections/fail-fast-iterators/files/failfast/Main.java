package failfast;

import java.util.ArrayList;
import java.util.ConcurrentModificationException;
import java.util.Iterator;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        List<String> orders = new ArrayList<>();
        orders.add("paid");
        orders.add("cancelled");
        orders.add("paid");
        orders.add("cancelled");
        try {
            for (String o : orders) {
                if (o.equals("cancelled")) {
                    orders.remove(o);
                }
            }
        } catch (ConcurrentModificationException e) {
            System.out.println("CME with " + orders.size() + " left");
        }

        Iterator<String> it = orders.iterator();
        while (it.hasNext()) {
            if (it.next().equals("cancelled")) {
                it.remove();
            }
        }
        System.out.println(orders);

        List<String> refunds = new ArrayList<>(List.of("paid", "cancelled", "refunded"));
        refunds.removeIf(o -> o.equals("cancelled"));
        System.out.println(refunds);
    }
}
