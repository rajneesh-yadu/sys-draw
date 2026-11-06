package parking;

public class Client {
    public static void main(String[] args) {
        ParkingLot lot = new ParkingLot();
        lot.addFloor(new Floor(1, 1, 2));
        Ticket ticket = lot.park(new Car("KA-01"));
        System.out.println("Parked " + ticket.plate() + " at spot " + ticket.spot());
        try {
            lot.park(new Truck("KA-09"));
        } catch (IllegalStateException e) {
            System.out.println(e.getMessage());
        }
    }
}
