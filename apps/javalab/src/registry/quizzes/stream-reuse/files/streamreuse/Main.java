package streamreuse;

import java.util.stream.IntStream;

public class Main {
    public static void main(String[] args) {
        IntStream evens = IntStream.rangeClosed(1, 6).filter(n -> n % 2 == 0);
        System.out.println(evens.sum());
        try {
            System.out.println(evens.max().getAsInt());
        } catch (IllegalStateException e) {
            System.out.println("already used");
        }
    }
}
