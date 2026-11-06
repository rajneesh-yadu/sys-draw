/**
 * Diagram test fixture: a small parking-lot design whose CodeModel has all six relationship kinds,
 * an interface, an abstract class, a record, an enum, static and abstract members and two packages.
 */
import type { SourceFile } from '@/core';

export const allRelationsFiles: SourceFile[] = [
  {
    path: 'parking/ParkingLot.java',
    content: `package parking;

import java.util.ArrayList;
import java.util.List;
import parking.pricing.FeeStrategy;

public class ParkingLot {
    private static int lots = 0;
    private final List<Floor> floors = new ArrayList<>();
    private final FeeStrategy fees;
    private Display display;

    public ParkingLot(FeeStrategy fees) {
        this.fees = fees;
        lots++;
    }

    public Ticket park(Vehicle v) {
        return new Ticket(v);
    }

    public static int count() {
        return lots;
    }
}
`,
  },
  {
    path: 'parking/Floor.java',
    content: `package parking;

public class Floor {
    private int number;
}
`,
  },
  {
    path: 'parking/Display.java',
    content: `package parking;

public class Display {
    public void show(String text) {}
}
`,
  },
  {
    path: 'parking/Ticket.java',
    content: `package parking;

public record Ticket(Vehicle vehicle) {}
`,
  },
  {
    path: 'parking/Vehicle.java',
    content: `package parking;

public abstract class Vehicle {
    protected String plate;

    public abstract Size size();
}
`,
  },
  {
    path: 'parking/Car.java',
    content: `package parking;

public class Car extends Vehicle {
    @Override
    public Size size() {
        return Size.SMALL;
    }
}
`,
  },
  {
    path: 'parking/Size.java',
    content: `package parking;

public enum Size {
    SMALL,
    LARGE
}
`,
  },
  {
    path: 'parking/pricing/FeeStrategy.java',
    content: `package parking.pricing;

public interface FeeStrategy {
    long fee(long minutes);
}
`,
  },
  {
    path: 'parking/pricing/HourlyFee.java',
    content: `package parking.pricing;

public class HourlyFee implements FeeStrategy {
    @Override
    public long fee(long minutes) {
        return (minutes + 59) / 60 * 50;
    }
}
`,
  },
];
