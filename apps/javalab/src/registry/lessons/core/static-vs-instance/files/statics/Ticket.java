package statics;

public class Ticket {
    static int issued = 0;
    final int number;

    Ticket() {
        issued++;
        number = issued;
    }
}
