package parking;

public class Car extends Vehicle {
    public Car(String plate) {
        super(plate);
    }

    @Override
    public int size() {
        return 2;
    }
}
