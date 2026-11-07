package logging;

import java.time.Clock;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Entry point: owns the level tree, the outputs and one Logger per name. Not a Singleton: tests
 * and apps create their own (inject it where needed).
 */
public class LoggerFactory {
    private final Clock clock;
    private final Levels levels = new Levels();
    private final Dispatcher dispatcher = new Dispatcher();
    private final Map<String, Logger> loggers = new ConcurrentHashMap<>();

    public LoggerFactory(Clock clock) {
        this.clock = clock;
    }

    public Logger getLogger(String name) {
        return loggers.computeIfAbsent(name, n -> new Logger(n, clock, levels, dispatcher));
    }

    public void setLevel(String name, Level level) {
        levels.set(name, level);
    }

    public Level effectiveLevel(String name) {
        return levels.effective(name);
    }

    public void addSink(Level minimum, Sink sink) {
        addSink(minimum, sink, new PlainFormatter());
    }

    public void addSink(Level minimum, Sink sink, Formatter formatter) {
        dispatcher.add(new Appender(minimum, sink, formatter));
    }
}
