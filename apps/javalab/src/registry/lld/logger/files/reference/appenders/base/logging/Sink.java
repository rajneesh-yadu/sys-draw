package logging;

/**
 * Where formatted lines end up: the console, a file, a network socket. A sink is not required to
 * be thread-safe: the framework must never call one sink from two threads at the same time.
 */
public interface Sink {
    void write(String line);
}
