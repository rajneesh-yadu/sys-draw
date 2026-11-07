package vending;

/** A product in a slot: {@code code} is the slot label on the machine ("A1"), price in coins. */
public record Product(String code, String name, int price) {}
