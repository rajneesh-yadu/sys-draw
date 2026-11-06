package parking;

public class Car extends Vehicle {
    public Car(String plate) {
        super(plate);
    }

    @Override
    public SpotSize size() {
        return SpotSize.MEDIUM;
    }

    @Override
    public long hourlyRate() {
        return 20;
    }
}
