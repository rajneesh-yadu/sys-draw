package demo;

import java.util.HashSet;
import java.util.Set;

/** A HashSet is a HashMap whose values are one shared dummy object. */
public class Tags {
  public static void main(String[] args) {
    Set<String> tags = new HashSet<>();
    tags.add("java");
    tags.add("oop");
    tags.add("lld");
    boolean added = tags.add("java");
    System.out.println(tags.size() + " " + added);
  }
}
