package arraylistaslistfixed;

import java.util.Arrays;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        String[] arr = {"a", "b", "c"};
        List<String> view = Arrays.asList(arr);
        view.set(0, "z");
        System.out.println(arr[0]);
        try {
            view.add("d");
        } catch (UnsupportedOperationException e) {
            System.out.println("fixed size");
        }
    }
}
