package optionalorelseeager;

import java.util.Optional;

public class Main {
    static String load() {
        System.out.println("loading default");
        return "default";
    }

    public static void main(String[] args) {
        Optional<String> name = Optional.of("ana");
        System.out.println(name.orElse(load()));
        System.out.println(name.orElseGet(Main::load));
    }
}
