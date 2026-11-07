package jdk;

/**
 * Flyweights built into Java: Integer.valueOf caches -128..127 and string literals are interned
 * in the String pool. Both are why == happens to work for small numbers and literals and must
 * not be relied on.
 */
public class Main {
    public static void main(String[] args) {
        System.out.println(Integer.valueOf(127) == Integer.valueOf(127));
        System.out.println(Integer.valueOf(128) == Integer.valueOf(128));
        String a = "rider";
        String b = "rider";
        System.out.println(a == b);
        System.out.println(new String("rider") == a);
        System.out.println(new String("rider").intern() == a);
    }
}
