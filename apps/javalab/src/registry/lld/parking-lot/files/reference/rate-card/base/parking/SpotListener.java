package parking;

/** Told when the free-spot count of a floor changes (display boards). */
public interface SpotListener {
    void freeSpotsChanged(int floor, SpotSize size, int free);
}
