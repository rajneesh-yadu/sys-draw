package cowlistsnapshot;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

public class Main {
    public static void main(String[] args) {
        List<String> l = new CopyOnWriteArrayList<>(List.of("a", "b"));
        int seen = 0;
        for (String s : l) {
            l.add(s + "!");
            seen++;
        }
        System.out.println(seen + " " + l);
    }
}
