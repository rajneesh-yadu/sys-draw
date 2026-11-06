package erasure;

/** After compilation T is just Object: the field and get() work on Object, callers get a cast. */
public class Box<T> {
    private final T value;

    Box(T value) {
        this.value = value;
    }

    T get() {
        return value;
    }
}
