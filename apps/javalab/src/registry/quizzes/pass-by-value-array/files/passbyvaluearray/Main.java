package passbyvaluearray;

import java.util.Arrays;

public class Main {
    static void fill(int[] nums) {
        nums[0] = 9;
        nums = new int[] {7, 7, 7};
        nums[1] = 8;
    }

    public static void main(String[] args) {
        int[] nums = {1, 2, 3};
        fill(nums);
        System.out.println(Arrays.toString(nums));
    }
}
