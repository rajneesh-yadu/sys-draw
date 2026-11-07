package finalreferencemutable;

import java.util.ArrayList;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        final List<String> names = new ArrayList<>();
        names.add("ana");
        names.add("bo");
        names.remove("ana");
        System.out.println(names);
    }
}
