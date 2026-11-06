package heap;

import java.util.Comparator;
import java.util.PriorityQueue;

public class Main {
    public static void main(String[] args) {
        PriorityQueue<Integer> tickets = new PriorityQueue<>();
        int[] severities = {5, 3, 8, 1, 9, 2};
        for (int s : severities) {
            tickets.offer(s);
        }
        System.out.println(tickets);

        StringBuilder order = new StringBuilder();
        while (!tickets.isEmpty()) {
            order.append(tickets.poll()).append(' ');
        }
        System.out.println(order.toString().trim());

        PriorityQueue<Integer> largest = new PriorityQueue<>(Comparator.reverseOrder());
        largest.offer(5);
        largest.offer(3);
        largest.offer(8);
        System.out.println(largest.peek());
    }
}
