package vending;

import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/** The coins inside the machine. Pays change greedily, largest coin first. */
class CashBox {
    private static final Coin[] LARGEST_FIRST = {Coin.TEN, Coin.FIVE, Coin.TWO, Coin.ONE};
    private final Map<Coin, Integer> coins = new EnumMap<>(Coin.class);

    void add(Coin coin, int count) {
        if (count < 0) throw new IllegalArgumentException("count < 0");
        coins.merge(coin, count, Integer::sum);
    }

    void addAll(List<Coin> paid) {
        paid.forEach(c -> add(c, 1));
    }

    void removeAll(List<Coin> paid) {
        paid.forEach(c -> coins.merge(c, -1, Integer::sum));
    }

    int count(Coin coin) {
        return coins.getOrDefault(coin, 0);
    }

    /** Take coins worth exactly {@code amount}; empty (and nothing taken) when impossible. */
    Optional<List<Coin>> takeChange(int amount) {
        List<Coin> change = new ArrayList<>();
        int left = amount;
        for (Coin c : LARGEST_FIRST) {
            int n = Math.min(count(c), left / c.value());
            for (int i = 0; i < n; i++) change.add(c);
            left -= n * c.value();
        }
        if (left != 0) return Optional.empty();
        removeAll(change);
        return Optional.of(change);
    }
}
