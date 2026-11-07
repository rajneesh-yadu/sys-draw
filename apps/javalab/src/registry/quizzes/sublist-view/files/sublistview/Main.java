package sublistview;

import java.util.ArrayList;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        List<Integer> nums = new ArrayList<>(List.of(1, 2, 3, 4, 5));
        nums.subList(1, 3).clear();
        System.out.println(nums);
    }
}
