package catalog;

/** A leaf. */
public record Product(String name, long price) implements PriceItem {}
