package demo;

import java.util.TreeMap;
import java.util.TreeSet;

/** Keys inserted in order force red-black rotations that keep the tree balanced. */
public class Ranks {
  public static void main(String[] args) {
    TreeMap<Integer, String> ranks = new TreeMap<>();
    for (int i = 1; i <= 7; i++) {
      ranks.put(i * 10, "r" + i);
    }
    ranks.remove(40);
    TreeSet<String> names = new TreeSet<>();
    names.add("mia");
    names.add("al");
    names.add("zoe");
    System.out.println(ranks.firstKey() + " " + names.first());
  }
}
