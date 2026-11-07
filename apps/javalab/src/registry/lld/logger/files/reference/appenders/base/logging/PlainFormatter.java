package logging;

/** {@code 2026-03-04T09:00:00Z INFO com.shop.orders - Order 42 placed} */
public class PlainFormatter implements Formatter {
    @Override
    public String format(LogRecord record) {
        return record.time() + " " + record.level() + " " + record.logger() + " - " + record.message();
    }
}
