package treemapnavigation;

import java.util.TreeMap;

public class Main {
    public static void main(String[] args) {
        TreeMap<Integer, String> fees = new TreeMap<>();
        fees.put(0, "free");
        fees.put(60, "1h");
        fees.put(180, "3h");
        System.out.println(fees.floorEntry(90).getValue());
        System.out.println(fees.ceilingKey(61));
        System.out.println(fees.headMap(60));
    }
}
