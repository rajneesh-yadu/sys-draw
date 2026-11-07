package longcacheequalstype;

public class Main {
    public static void main(String[] args) {
        Long id = 42L;
        System.out.println(id.equals(42));
        System.out.println(id.equals(42L));
        System.out.println(id == 42);
    }
}
