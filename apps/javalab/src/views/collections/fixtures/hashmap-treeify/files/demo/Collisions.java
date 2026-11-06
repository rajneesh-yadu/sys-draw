package demo;

import java.util.HashMap;
import java.util.Map;

/** Nine keys with the same hash: one bucket, then a tree bin once the table is big enough. */
public class Collisions {
  record Key(int id) {
    @Override
    public int hashCode() {
      return 7; // every key lands in bucket 7
    }
  }

  public static void main(String[] args) {
    Map<Key, String> big = new HashMap<>(64);
    for (int i = 0; i < 9; i++) {
      big.put(new Key(i), "v" + i);
    }
    Map<Key, String> small = new HashMap<>();
    for (int i = 0; i < 9; i++) {
      small.put(new Key(i), "v" + i);
    }
    System.out.println(big.size() + " " + small.size());
  }
}
