package stringbuildershared;

public class Main {
    public static void main(String[] args) {
        StringBuilder a = new StringBuilder("ab");
        StringBuilder b = a;
        b.append("cd");
        String s = a.toString();
        a.append("ef");
        System.out.println(b + " " + s);
    }
}
