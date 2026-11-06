package statics;

public class Main {
    public static void main(String[] args) {
        Ticket t1 = new Ticket();
        Ticket t2 = new Ticket();
        System.out.println(t1.number + " " + t2.number + " " + Ticket.issued);
    }
}
