package finals;

import java.util.ArrayList;
import java.util.List;

public class Settings {
    final String env;
    final List<String> tags = new ArrayList<>();

    Settings(String env) {
        this.env = env;
    }
}
