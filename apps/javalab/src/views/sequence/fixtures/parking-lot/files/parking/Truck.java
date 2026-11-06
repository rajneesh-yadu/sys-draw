package parking;

public class Truck extends Vehicle {
    public Truck(String plate) {
        super(plate);
    }

    @Override
    public int size() {
        return 3;
    }
}
