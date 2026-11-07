package ternaryunboxing;

public class Main {
    static Integer cached() { return null; }

    public static void main(String[] args) {
        boolean useCache = true;
        try {
            Integer value = useCache ? cached() : 0;
            System.out.println("value " + value);
        } catch (NullPointerException e) {
            System.out.println("NPE");
        }
    }
}
