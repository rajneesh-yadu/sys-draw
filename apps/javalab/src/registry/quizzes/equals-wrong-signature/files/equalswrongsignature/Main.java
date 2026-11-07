package equalswrongsignature;

import java.util.HashSet;
import java.util.Set;

class Money {
    final long cents;
    Money(long cents) { this.cents = cents; }

    public boolean equals(Money other) {
        return other != null && cents == other.cents;
    }

    @Override
    public int hashCode() { return Long.hashCode(cents); }
}

public class Main {
    public static void main(String[] args) {
        Set<Money> set = new HashSet<>();
        set.add(new Money(500));
        set.add(new Money(500));
        System.out.println(set.size());
    }
}
