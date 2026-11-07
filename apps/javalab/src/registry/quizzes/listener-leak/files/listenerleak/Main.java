package listenerleak;

import java.util.ArrayList;
import java.util.List;

class EventBus {
    static final List<Runnable> listeners = new ArrayList<>();
    static void subscribe(Runnable r) { listeners.add(r); }
}

public class Main {
    public static void main(String[] args) {
        for (int i = 0; i < 3; i++) {
            byte[] screenState = new byte[1024];
            EventBus.subscribe(() -> System.out.println(screenState.length));
        }
        System.out.println(EventBus.listeners.size());
    }
}
