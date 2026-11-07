package vending;

import java.util.List;

/** What drops out of the machine: the product and the change, largest coins first. */
public record Sale(Product product, List<Coin> change) {}
