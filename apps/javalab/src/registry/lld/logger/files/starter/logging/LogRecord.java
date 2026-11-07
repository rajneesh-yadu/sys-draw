package logging;

import java.time.Instant;

/** One log event: when, how severe, which logger, and the message with its placeholders filled. */
public record LogRecord(Instant time, Level level, String logger, String message) {}
