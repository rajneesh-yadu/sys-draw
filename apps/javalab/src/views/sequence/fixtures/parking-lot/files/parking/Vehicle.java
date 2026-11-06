package parking;

public abstract class Vehicle {
    private final String plate;

    protected Vehicle(String plate) {
        this.plate = plate;
    }

    public String plate() {
        return plate;
    }

    public abstract int size();
}
