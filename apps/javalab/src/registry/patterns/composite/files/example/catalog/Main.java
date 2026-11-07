package catalog;

public class Main {
    public static void main(String[] args) {
        Bundle desk = new Bundle("Desk kit", 10)
                .add(new Product("Keyboard", 3000))
                .add(new Product("Mouse", 1000));
        Bundle office = new Bundle("Office setup", 5)
                .add(desk)
                .add(new Product("Monitor", 12000));
        System.out.println(desk.name() + " = " + desk.price());
        System.out.println(office.name() + " = " + office.price());
    }
}
