package demo;

/** Check-then-act: both threads see the seat as free, then both book it. */
public class SeatBooking {
    static class Seat {
        final String number;
        String bookedBy;

        Seat(String number) {
            this.number = number;
        }
    }

    static final Seat seat = new Seat("A7");

    public static void main(String[] args) throws InterruptedException {
        Thread alice = new Thread(() -> book("alice"), "alice");
        Thread bob = new Thread(() -> book("bob"), "bob");
        alice.start();
        bob.start();
        alice.join();
        bob.join();
        System.out.println("seat " + seat.number + " belongs to " + seat.bookedBy);
    }

    static void book(String user) {
        if (seat.bookedBy == null) { // check
            pause();
            seat.bookedBy = user; // act
            System.out.println(user + " booked " + seat.number);
        } else {
            System.out.println(user + ": seat taken");
        }
    }

    static void pause() {
        try {
            Thread.sleep(50);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
