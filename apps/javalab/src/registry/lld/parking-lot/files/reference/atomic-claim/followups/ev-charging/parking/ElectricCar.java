package parking;

public class ElectricCar extends Vehicle implements Chargeable {
    public ElectricCar(String plate) {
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

    @Override
    public long chargingRate() {
        return 15;
    }
}
