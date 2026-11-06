package birds;

public class Sparrow implements FlyingBird {
    @Override
    public void eat() {
        System.out.println("peck");
    }

    @Override
    public void fly() {
        System.out.println("flap flap");
    }
}
