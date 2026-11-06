package staff;

public class HumanWorker implements Workable, Living {
    private int hours;

    @Override
    public void work() {
        hours++;
    }

    @Override
    public void eat() {
        System.out.println("lunch");
    }

    @Override
    public void sleep() {
        hours = 0;
    }

    @Override
    public boolean tired() {
        return hours > 8;
    }
}
