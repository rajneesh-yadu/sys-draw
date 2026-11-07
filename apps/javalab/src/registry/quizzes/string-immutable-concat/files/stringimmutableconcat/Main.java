package stringimmutableconcat;

public class Main {
    public static void main(String[] args) {
        String s = "java";
        s.concat(" rocks");
        s.toUpperCase();
        String t = s.replace('a', 'o');
        System.out.println(s + " " + t);
    }
}
