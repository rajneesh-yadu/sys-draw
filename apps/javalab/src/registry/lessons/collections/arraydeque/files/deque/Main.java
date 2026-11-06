package deque;

import java.util.ArrayDeque;

public class Main {
    public static void main(String[] args) {
        ArrayDeque<String> history = new ArrayDeque<>();
        history.push("home");
        history.push("search");
        history.push("product");
        String back = history.pop();

        ArrayDeque<Integer> queue = new ArrayDeque<>(4);
        for (int i = 1; i <= 4; i++) {
            queue.offer(i);
        }
        queue.poll();
        queue.poll();
        queue.offer(5);
        queue.offer(6);
        queue.offer(7);

        System.out.println(back + " " + history.peek());
        System.out.println(queue);
    }
}
