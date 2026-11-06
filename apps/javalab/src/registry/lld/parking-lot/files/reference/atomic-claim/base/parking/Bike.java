package parking;

public class Bike extends Vehicle {
    public Bike(String plate) {
        super(plate);
    }

    @Override
    public SpotSize size() {
        return SpotSize.SMALL;
    }

    @Override
    public long hourlyRate() {
        return 10;
    }
}
