package sessions;

/** A logged-in user and the minute of the day the session expires. */
public record Session(String user, int expiresAtMinute) {}
