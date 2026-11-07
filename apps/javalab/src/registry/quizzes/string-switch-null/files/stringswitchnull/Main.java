package stringswitchnull;

public class Main {
    static String greet(String name) {
        if (name.equals("admin")) {
            return "Welcome back, boss";
        }
        return "Hello " + name;
    }

    public static void main(String[] args) {
        System.out.println(greet("ana"));
        System.out.println(greet("admin"));
    }
}
