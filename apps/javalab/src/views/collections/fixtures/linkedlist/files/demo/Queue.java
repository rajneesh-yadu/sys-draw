package demo;

import java.util.LinkedList;

/** Doubly linked nodes: adding at either end never copies anything. */
public class Queue {
  public static void main(String[] args) {
    LinkedList<String> line = new LinkedList<>();
    line.add("ana");
    line.add("ben");
    line.add("cai");
    line.addFirst("vip");
    String last = line.removeLast();
    System.out.println(line + " " + last);
  }
}
