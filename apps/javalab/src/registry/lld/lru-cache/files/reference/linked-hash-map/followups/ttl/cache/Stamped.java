package cache;

import java.time.Instant;

/** A cached value and when it expires (null: never). */
record Stamped<V>(V value, Instant expiresAt) {
    boolean expiredAt(Instant now) {
        return expiresAt != null && !now.isBefore(expiresAt);
    }
}
