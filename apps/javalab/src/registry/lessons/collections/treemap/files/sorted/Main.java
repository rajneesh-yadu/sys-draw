package sorted;

import java.util.TreeMap;

public class Main {
    public static void main(String[] args) {
        TreeMap<Integer, String> slots = new TreeMap<>();
        int[] times = {900, 1300, 1000, 1500, 1100, 1200, 1400};
        for (int t : times) {
            slots.put(t, "free");
        }
        System.out.println(slots.firstKey() + " " + slots.lastKey());
        System.out.println(slots.floorKey(1250) + " " + slots.ceilingKey(1250));
        System.out.println(slots.headMap(1100).keySet());
    }
}
