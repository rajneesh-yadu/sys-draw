package lists;

import java.util.ArrayList;
import java.util.LinkedList;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        List<Integer> array = new ArrayList<>();
        for (int i = 1; i <= 11; i++) {
            array.add(i);
        }
        LinkedList<Integer> linked = new LinkedList<>();
        linked.add(1);
        linked.add(2);
        linked.add(3);
        linked.addFirst(0);
        array.add(0, 0);
        System.out.println(array.size() + " " + linked);
        System.out.println(array.get(5) + " " + linked.get(2));
    }
}
