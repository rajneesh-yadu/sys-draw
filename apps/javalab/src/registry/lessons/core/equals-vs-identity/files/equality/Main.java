package equality;

public class Main {
    public static void main(String[] args) {
        Book a = new Book("978-0134685991");
        Book b = new Book("978-0134685991");
        Book c = a;

        System.out.println(a == b);
        System.out.println(a.equals(b));
        System.out.println(a == c);
    }
}
