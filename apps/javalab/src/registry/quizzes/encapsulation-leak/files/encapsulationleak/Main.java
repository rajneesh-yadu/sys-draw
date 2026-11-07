package encapsulationleak;

import java.util.ArrayList;
import java.util.List;

class Team {
    private final List<String> members = new ArrayList<>();

    void join(String name) {
        if (members.size() >= 3) throw new IllegalStateException("full");
        members.add(name);
    }

    List<String> getMembers() { return members; }
}

public class Main {
    public static void main(String[] args) {
        Team t = new Team();
        t.join("a");
        t.join("b");
        t.join("c");
        t.getMembers().add("d");
        System.out.println(t.getMembers().size());
    }
}
