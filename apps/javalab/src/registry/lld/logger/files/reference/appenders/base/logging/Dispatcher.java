package logging;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Hands every record to each appender in turn; each decides for itself whether to write it
 * (a chain of responsibility where every link may handle the record and always passes it on).
 */
class Dispatcher {
    private final List<Appender> appenders = new CopyOnWriteArrayList<>();

    void add(Appender appender) {
        appenders.add(appender);
    }

    void dispatch(LogRecord record) {
        for (Appender a : appenders) a.append(record);
    }
}
