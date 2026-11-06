package parking;

/** A vehicle that charges when it gets a charging spot. */
public interface Chargeable {
    /** Extra per started hour in a charging spot. */
    long chargingRate();
}
