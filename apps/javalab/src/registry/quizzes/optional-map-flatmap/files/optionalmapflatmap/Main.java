package optionalmapflatmap;

import java.util.Map;
import java.util.Optional;

public class Main {
    static final Map<String, String> MANAGER = Map.of("ana", "bo");

    static Optional<String> managerOf(String name) { return Optional.ofNullable(MANAGER.get(name)); }

    public static void main(String[] args) {
        System.out.println(managerOf("ana").flatMap(Main::managerOf).orElse("nobody"));
        System.out.println(managerOf("ana").map(String::toUpperCase).orElse("nobody"));
    }
}
