package logging;

/** Turns a record into one line of text. */
public interface Formatter {
    String format(LogRecord record);
}
