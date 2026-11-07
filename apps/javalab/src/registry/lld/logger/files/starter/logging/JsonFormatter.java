package logging;

/**
 * {@code {"time":"2026-03-04T09:00:00Z","level":"INFO","logger":"com.shop","message":"Hi"}},
 * with {@code \}, {@code "} and newlines in the message escaped as {@code \\}, {@code \"} and
 * {@code \n}.
 */
public class JsonFormatter implements Formatter {
    @Override
    public String format(LogRecord record) {
        throw new UnsupportedOperationException("TODO: JSON format");
    }
}
