package supercallchain;

class Vehicle {
    Vehicle() { this("unknown"); System.out.println("Vehicle()"); }
    Vehicle(String kind) { System.out.println("Vehicle(" + kind + ")"); }
}

class Car extends Vehicle {
    Car() { super("car"); System.out.println("Car()"); }
}

public class Main {
    public static void main(String[] args) {
        new Car();
    }
}
