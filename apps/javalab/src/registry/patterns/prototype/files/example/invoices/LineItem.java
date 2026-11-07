package invoices;

/** Immutable, so copies can share line items safely. */
public record LineItem(String sku, long paise) {}
