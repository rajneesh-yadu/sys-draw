package parking;

import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/** Number plates with a monthly pass. */
public class MonthlyPasses {
    private final Set<String> plates = ConcurrentHashMap.newKeySet();

    public void add(String plate) {
        plates.add(plate);
    }

    public boolean has(String plate) {
        return plates.contains(plate);
    }
}
