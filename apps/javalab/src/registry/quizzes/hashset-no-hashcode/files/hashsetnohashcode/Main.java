package hashsetnohashcode;

import java.util.HashSet;
import java.util.Set;

class Tag {
    final String name;
    Tag(String name) { this.name = name; }

    @Override
    public boolean equals(Object o) {
        return o instanceof Tag t && t.name.equalsIgnoreCase(name);
    }
}

public class Main {
    public static void main(String[] args) {
        Set<Tag> tags = new HashSet<>();
        tags.add(new Tag("java"));
        tags.add(new Tag("java"));
        System.out.println(tags.size());
    }
}
