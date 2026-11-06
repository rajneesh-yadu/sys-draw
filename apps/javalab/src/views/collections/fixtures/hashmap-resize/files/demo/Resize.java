package demo;

import java.util.HashMap;
import java.util.Map;

/** 16 buckets, load factor 0.75: the 13th entry doubles the table to 32. */
public class Resize {
  public static void main(String[] args) {
    Map<String, Integer> stock = new HashMap<>();
    String[] fruit = {
      "apple", "banana", "cherry", "date", "elder", "fig", "grape",
      "kiwi", "lemon", "mango", "nectar", "olive", "peach", "quince"
    };
    for (int i = 0; i < fruit.length; i++) {
      stock.put(fruit[i], i);
    }
    stock.put("apple", 99);
    stock.remove("fig");
    System.out.println(stock.size());
  }
}
