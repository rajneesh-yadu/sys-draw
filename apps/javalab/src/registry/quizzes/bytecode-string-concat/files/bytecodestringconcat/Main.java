package bytecodestringconcat;

public class Main {
    static String slow(int n) {
        String s = "";
        for (int i = 0; i < n; i++) s += i;
        return s;
    }

    static String fast(int n) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < n; i++) sb.append(i);
        return sb.toString();
    }

    public static void main(String[] args) {
        System.out.println(slow(500).equals(fast(500)));
    }
}
