package parking;

public class Main {
    public static void main(String[] args) {
        FeeStrategy pricing = new HourlyFee(20);
        Ticket[] tickets = { new Ticket("KA-01", 2), null };
        for (Ticket t : tickets) {
            System.out.println(t.plate() + " pays " + pricing.fee(t.hours()));
        }
    }
}
