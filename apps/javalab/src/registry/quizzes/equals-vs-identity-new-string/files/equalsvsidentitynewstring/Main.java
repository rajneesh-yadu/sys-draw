package equalsvsidentitynewstring;

public class Main {
    public static void main(String[] args) {
        String a = new String("id-7");
        String b = new String("id-7");
        System.out.println(a == b);
        System.out.println(a.equals(b));
        System.out.println(a.hashCode() == b.hashCode());
    }
}
