package demo;

public class Strings {
    public static void main(String[] args) {
        String a = "java";
        String b = "java";
        String c = new String("java");
        String d = c.intern();
        String e = "ja" + "va";
        StringBuilder sb = new StringBuilder("ja");
        sb.append("va");
        String f = sb.toString();
        Integer small1 = 127;
        Integer small2 = 127;
        Integer big1 = 1000;
        Integer big2 = 1000;
        System.out.println((a == b) + " " + (a == c) + " " + (a == d) + " " + (a == e) + " " + (a == f));
        System.out.println((small1 == small2) + " " + (big1 == big2));
    }
}
