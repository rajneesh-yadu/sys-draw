package parking;

public class ElectricCar extends Vehicle implements Chargeable {
    public ElectricCar(String plate) {
        super(plate);
    }

    @Override
    public SpotSize size() {
        return SpotSize.MEDIUM;
    }
}
