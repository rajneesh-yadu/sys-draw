package logging;

/**
 * A named logger, obtained from {@link LoggerFactory#getLogger}. Messages may contain {@code {}}
 * placeholders, filled with the arguments in order ({@code String.valueOf}); a placeholder
 * without an argument stays as {@code {}}, and extra arguments are ignored.
 */
public class Logger {

    public String name() {
        throw new UnsupportedOperationException("TODO: name");
    }

    /** Would a message at this level be logged (by the logger's effective level)? */
    public boolean isEnabled(Level level) {
        throw new UnsupportedOperationException("TODO: isEnabled");
    }

    public void debug(String message, Object... args) {
        throw new UnsupportedOperationException("TODO: debug");
    }

    public void info(String message, Object... args) {
        throw new UnsupportedOperationException("TODO: info");
    }

    public void warn(String message, Object... args) {
        throw new UnsupportedOperationException("TODO: warn");
    }

    public void error(String message, Object... args) {
        throw new UnsupportedOperationException("TODO: error");
    }
}
