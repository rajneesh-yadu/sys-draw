package logging;

/**
 * One output: a minimum level, a formatter (Strategy) and a sink. The lock makes sure the sink
 * is never written by two threads at once, so sinks themselves need not be thread-safe.
 */
class Appender {
    private final Level minimum;
    private final Sink sink;
    private final Formatter formatter;

    Appender(Level minimum, Sink sink, Formatter formatter) {
        this.minimum = minimum;
        this.sink = sink;
        this.formatter = formatter;
    }

    void append(LogRecord record) {
        if (record.level().compareTo(minimum) < 0) return;
        String line = formatter.format(record);
        synchronized (this) {
            sink.write(line);
        }
    }
}
