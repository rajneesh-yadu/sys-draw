package logging;

import java.time.Clock;

/**
 * The logging framework's entry point. The tests use only the public methods of this class, of
 * Logger and of the two formatters, so keep these signatures. Everything behind them is your
 * design.
 *
 * <p>Rules (the clarifying-question defaults):
 *
 * <ul>
 *   <li>Logger names are dotted: {@code com.shop} is the parent of {@code com.shop.orders} (but not
 *       of {@code com.shopping}). The root logger's name is {@code ""}.
 *   <li>A logger's effective level is the level set for its own name, else for the nearest
 *       parent, else the root's (INFO unless set). Changing a level affects existing loggers.
 *   <li>A message is logged when its level is at least the logger's effective level. It then goes
 *       to every sink whose minimum level it reaches, in the order the sinks were added, each with
 *       its own formatter (PlainFormatter by default). Every record's time comes from the clock.
 *   <li>The same name always gives the same Logger instance.
 *   <li>Many threads log at the same time: no line is lost, a sink is never called by two threads
 *       at once, and each thread's lines keep their order.
 * </ul>
 */
public class LoggerFactory {

    public LoggerFactory(Clock clock) {
        throw new UnsupportedOperationException("TODO: an empty framework, root level INFO");
    }

    public Logger getLogger(String name) {
        throw new UnsupportedOperationException("TODO: one logger per name");
    }

    /** Set the level for a name ({@code ""} for the root). */
    public void setLevel(String name, Level level) {
        throw new UnsupportedOperationException("TODO: set level");
    }

    /** The level that applies to this name (its own, the nearest parent's or the root's). */
    public Level effectiveLevel(String name) {
        throw new UnsupportedOperationException("TODO: effective level");
    }

    /** Send records of at least {@code minimum} to the sink, as plain lines. */
    public void addSink(Level minimum, Sink sink) {
        throw new UnsupportedOperationException("TODO: add sink");
    }

    /** Send records of at least {@code minimum} to the sink, formatted by {@code formatter}. */
    public void addSink(Level minimum, Sink sink, Formatter formatter) {
        throw new UnsupportedOperationException("TODO: add sink with a formatter");
    }
}
