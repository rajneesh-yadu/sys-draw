package demo;

import java.util.PriorityQueue;

/** A binary min-heap in an array: the smallest element is always at index 0. */
public class Tasks {
  public static void main(String[] args) {
    PriorityQueue<Integer> pq = new PriorityQueue<>();
    int[] priorities = {5, 3, 8, 1, 4, 7};
    for (int p : priorities) {
      pq.offer(p);
    }
    int first = pq.poll();
    System.out.println(first + " " + pq.peek());
  }
}
