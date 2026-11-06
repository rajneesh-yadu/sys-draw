package demo;

import java.util.ArrayList;
import java.util.List;

/** Capacity 10 on the first add, then x1.5 when full: 10 -> 15. */
public class Growth {
  public static void main(String[] args) {
    List<Integer> scores = new ArrayList<>();
    for (int i = 1; i <= 11; i++) {
      scores.add(i * 10);
    }
    scores.remove(0);
    System.out.println(scores.size());
  }
}
