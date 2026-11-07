package logging;

/** One JSON object per line; the message is escaped. */
public class JsonFormatter implements Formatter {
    @Override
    public String format(LogRecord record) {
        return "{\"time\":\"" + record.time()
                + "\",\"level\":\"" + record.level()
                + "\",\"logger\":\"" + escape(record.logger())
                + "\",\"message\":\"" + escape(record.message()) + "\"}";
    }

    private static String escape(String s) {
        return s.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", "\\n");
    }
}
