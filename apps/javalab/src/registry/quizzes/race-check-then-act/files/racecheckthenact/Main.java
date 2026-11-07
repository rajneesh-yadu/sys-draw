package racecheckthenact;

class Seats {
    private int free = 1;

    boolean reserve() {
        if (free > 0) {
            free--;
            return true;
        }
        return false;
    }
}

public class Main {
    public static void main(String[] args) {
        Seats s = new Seats();
        System.out.println(s.reserve() + " " + s.reserve());
    }
}
