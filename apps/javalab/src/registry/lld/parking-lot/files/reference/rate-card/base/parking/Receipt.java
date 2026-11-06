package parking;

import java.time.Instant;

/** What the driver gets at the exit gate: the ticket handed in, the exit time and the fee. */
public record Receipt(Ticket ticket, Instant exitTime, long amount) {}
