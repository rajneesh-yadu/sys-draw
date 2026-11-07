package switcharrownofallthrough;

public class Main {
    public static void main(String[] args) {
        int day = 6;
        String old = "";
        switch (day) {
            case 6: old += "sat ";
            case 7: old += "sun ";
            default: old += "any";
        }
        String modern = switch (day) {
            case 6, 7 -> "weekend";
            default -> "weekday";
        };
        System.out.println(old + " | " + modern);
    }
}
