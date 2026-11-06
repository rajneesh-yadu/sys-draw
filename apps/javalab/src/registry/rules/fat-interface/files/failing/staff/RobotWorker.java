package staff;

public class RobotWorker implements Worker {
    @Override
    public void work() {
        System.out.println("welding");
    }

    @Override
    public void eat() {}

    @Override
    public void sleep() {}
}
