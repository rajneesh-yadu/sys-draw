package holdersingletonlazy;

class Registry {
    private Registry() { System.out.println("Registry created"); }

    private static class Holder {
        static final Registry INSTANCE = new Registry();
    }

    static Registry get() { return Holder.INSTANCE; }
    static void hello() { System.out.println("hello"); }
}

public class Main {
    public static void main(String[] args) {
        Registry.hello();
        Registry a = Registry.get();
        Registry b = Registry.get();
        System.out.println(a == b);
    }
}
