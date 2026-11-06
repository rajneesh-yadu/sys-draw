package finals;

import java.util.ArrayList;
import java.util.List;

public class Main {
    static final int MAX_USERS = 3;

    public static void main(String[] args) {
        final List<String> users = new ArrayList<>();
        users.add("asha");
        users.add("ravi");

        Settings settings = new Settings("prod");
        settings.tags.add("beta");

        System.out.println(users.size() + "/" + MAX_USERS + " " + settings.env + " " + settings.tags);
    }
}
