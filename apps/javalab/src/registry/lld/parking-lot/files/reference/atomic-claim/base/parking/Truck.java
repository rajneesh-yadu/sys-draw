package parking;

public class Truck extends Vehicle {
    public Truck(String plate) {
        super(plate);
    }

    @Override
    public SpotSize size() {
        return SpotSize.LARGE;
    }

    @Override
    public long hourlyRate() {
        return 40;
    }
}
