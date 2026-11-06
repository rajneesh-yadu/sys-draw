package staff;

public class HumanWorker implements Worker {
    @Override
    public void work() {
        System.out.println("working");
    }

    @Override
    public void eat() {
        System.out.println("lunch");
    }

    @Override
    public void sleep() {
        System.out.println("zzz");
    }
}
