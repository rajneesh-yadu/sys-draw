package parking;

public class Van extends Vehicle {
    public Van(String plate) {
        super(plate);
    }

    @Override
    public SpotSize size() {
        return SpotSize.MEDIUM;
    }

    @Override
    public long hourlyRate() {
        return 30;
    }
}
