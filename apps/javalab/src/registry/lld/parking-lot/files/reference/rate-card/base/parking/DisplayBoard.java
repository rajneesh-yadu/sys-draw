package parking;

import java.util.EnumMap;
import java.util.HashMap;
import java.util.Map;

/** The board at the entrance: free spots per floor and size. */
public class DisplayBoard implements SpotListener {
    private final Map<Integer, Map<SpotSize, Integer>> free = new HashMap<>();

    @Override
    public void freeSpotsChanged(int floor, SpotSize size, int count) {
        free.computeIfAbsent(floor, f -> new EnumMap<>(SpotSize.class)).put(size, count);
    }

    public int shown(int floor, SpotSize size) {
        return free.getOrDefault(floor, Map.of()).getOrDefault(size, 0);
    }
}
