package cmesecondlastsurprise;

import java.util.ArrayList;
import java.util.ConcurrentModificationException;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        List<String> names = new ArrayList<>(List.of("ana", "bob", "cy"));
        try {
            for (String n : names) {
                if (n.equals("bob")) names.remove(n);
            }
            System.out.println(names);
        } catch (ConcurrentModificationException e) {
            System.out.println("CME");
        }
    }
}
