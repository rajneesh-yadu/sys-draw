package demo;

import java.util.concurrent.ConcurrentHashMap;

/** Bins like HashMap's, but a full bin becomes a TreeBin and the size is a striped counter. */
public class Counts {
  record Key(int id) {
    @Override
    public int hashCode() {
      return 3;
    }
  }

  public static void main(String[] args) {
    ConcurrentHashMap<String, Integer> hits = new ConcurrentHashMap<>();
    hits.put("home", 1);
    hits.put("cart", 2);
    hits.merge("home", 1, Integer::sum);
    ConcurrentHashMap<Key, Integer> same = new ConcurrentHashMap<>(64);
    for (int i = 0; i < 9; i++) {
      same.put(new Key(i), i);
    }
    System.out.println(hits.get("home") + " " + same.size());
  }
}
