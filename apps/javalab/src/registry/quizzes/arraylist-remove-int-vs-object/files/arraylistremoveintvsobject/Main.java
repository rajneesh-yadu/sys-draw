package arraylistremoveintvsobject;

import java.util.ArrayList;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        List<Integer> nums = new ArrayList<>(List.of(10, 20, 30, 1));
        nums.remove(1);
        nums.remove(Integer.valueOf(1));
        System.out.println(nums);
    }
}
