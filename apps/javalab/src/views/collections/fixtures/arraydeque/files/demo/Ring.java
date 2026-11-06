package demo;

import java.util.ArrayDeque;

/** A circular array: head moves backwards on addFirst and wraps around the end. */
public class Ring {
  public static void main(String[] args) {
    ArrayDeque<String> deque = new ArrayDeque<>();
    deque.addLast("a");
    deque.addLast("b");
    deque.addLast("c");
    deque.addFirst("z");
    deque.addFirst("y");
    String head = deque.pollFirst();
    String tail = deque.pollLast();
    System.out.println(head + tail + deque.size());
  }
}
