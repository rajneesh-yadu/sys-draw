package extendsreadonly;

import java.util.ArrayList;
import java.util.List;

public class Main {
    static double sum(List<? extends Number> nums) {
        double total = 0;
        for (Number n : nums) total += n.doubleValue();
        nums.add(0);
        return total;
    }

    public static void main(String[] args) {
        System.out.println(sum(new ArrayList<>(List.of(1, 2))));
    }
}
