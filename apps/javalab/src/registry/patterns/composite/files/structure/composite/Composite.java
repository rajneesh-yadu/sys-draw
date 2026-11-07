package composite;

import java.util.ArrayList;
import java.util.List;

public class Composite implements Component {
    private final List<Component> children = new ArrayList<>();

    public void add(Component child) {
        children.add(child);
    }

    @Override
    public int size() {
        int total = 0;
        for (Component c : children) total += c.size();
        return total;
    }
}
