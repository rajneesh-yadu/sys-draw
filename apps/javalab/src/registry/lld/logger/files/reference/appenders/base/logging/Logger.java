package logging;

import java.time.Clock;

/** A named logger: checks the effective level, builds the record and dispatches it. */
public class Logger {
    private final String name;
    private final Clock clock;
    private final Levels levels;
    private final Dispatcher dispatcher;

    Logger(String name, Clock clock, Levels levels, Dispatcher dispatcher) {
        this.name = name;
        this.clock = clock;
        this.levels = levels;
        this.dispatcher = dispatcher;
    }

    public String name() {
        return name;
    }

    public boolean isEnabled(Level level) {
        return level.compareTo(levels.effective(name)) >= 0;
    }

    public void debug(String message, Object... args) {
        log(Level.DEBUG, message, args);
    }

    public void info(String message, Object... args) {
        log(Level.INFO, message, args);
    }

    public void warn(String message, Object... args) {
        log(Level.WARN, message, args);
    }

    public void error(String message, Object... args) {
        log(Level.ERROR, message, args);
    }

    private void log(Level level, String message, Object[] args) {
        if (!isEnabled(level)) return;
        dispatcher.dispatch(new LogRecord(clock.instant(), level, name, Messages.fill(message, args)));
    }
}
