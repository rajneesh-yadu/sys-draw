package logging;

/** {@code time=... level=INFO logger=app message="Order 7"}: one more Formatter strategy. */
public class KeyValueFormatter implements Formatter {
    @Override
    public String format(LogRecord record) {
        String message = record.message().replace("\\", "\\\\").replace("\"", "\\\"");
        return "time=" + record.time()
                + " level=" + record.level()
                + " logger=" + record.logger()
                + " message=\"" + message + "\"";
    }
}
